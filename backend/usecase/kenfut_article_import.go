package usecase

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	htmltomarkdown "github.com/JohannesKaufmann/html-to-markdown/v2"
	"github.com/microcosm-cc/bluemonday"
	"golang.org/x/net/html"

	"github.com/chaitin/panda-wiki/domain"
	"github.com/chaitin/panda-wiki/utils"
)

const (
	articleFetchTimeout     = 20 * time.Second
	articleRehostTimeout    = 60 * time.Second
	maxArticleHTMLSize      = 5 * 1024 * 1024
	maxImportImageCount     = 50
	maxImportImageWorkers   = 4
	articleImportUserAgent  = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
	wechatDefaultRefererURL = "https://mp.weixin.qq.com/"
)

type remoteImageUploader func(ctx context.Context, kbID, imageURL, referer string) (string, error)

// ImportExternalArticle 抓取或解析外部/微信文章 HTML，转存防盗链图片并清洗冗余样式。
func (u *FileUsecase) ImportExternalArticle(ctx context.Context, req domain.KenFutImportArticleReq) (*domain.KenFutImportArticleResp, error) {
	kbID := strings.TrimSpace(req.KBID)
	if kbID == "" {
		return nil, errors.New("kb_id is required")
	}
	rawURL := strings.TrimSpace(req.URL)
	rawHTML := strings.TrimSpace(req.HTML)
	if rawURL == "" && rawHTML == "" {
		return nil, errors.New("url or html is required")
	}

	format := strings.ToLower(strings.TrimSpace(req.Format))
	if format == "" {
		format = "markdown"
	}
	if format != "markdown" && format != "html" && format != "raw_html" {
		return nil, fmt.Errorf("unsupported format: %s", format)
	}

	if rawHTML == "" {
		fetched, err := u.fetchExternalArticleHTML(ctx, rawURL)
		if err != nil {
			return nil, err
		}
		rawHTML = fetched
	} else if len(rawHTML) > maxArticleHTMLSize {
		return nil, fmt.Errorf("article body exceeds limit of %d bytes", maxArticleHTMLSize)
	}

	return processExternalArticleHTML(ctx, kbID, rawURL, rawHTML, format, u.UploadFileByUrlWithReferer)
}

func (u *FileUsecase) fetchExternalArticleHTML(ctx context.Context, targetURL string) (string, error) {
	fetchCtx, cancel := context.WithTimeout(ctx, articleFetchTimeout)
	defer cancel()

	validatedIPs, err := utils.ResolveURLForSSRFWithContext(fetchCtx, targetURL)
	if err != nil {
		return "", fmt.Errorf("invalid article url: %w", err)
	}

	req, err := http.NewRequestWithContext(fetchCtx, http.MethodGet, targetURL, nil)
	if err != nil {
		return "", fmt.Errorf("failed to create article request: %w", err)
	}
	req.Header.Set("User-Agent", articleImportUserAgent)
	req.Header.Set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
	req.Header.Set("Accept-Language", "zh-CN,zh;q=0.9,en;q=0.8")

	client := u.httpClientForIPs(validatedIPs)
	defer client.CloseIdleConnections()

	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("failed to fetch article: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 && resp.StatusCode < 400 {
		return "", errors.New("article url redirect is not allowed")
	}
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("failed to fetch article, status: %d", resp.StatusCode)
	}

	body, err := io.ReadAll(io.LimitReader(resp.Body, maxArticleHTMLSize+1))
	if err != nil {
		return "", fmt.Errorf("failed to read article body: %w", err)
	}
	if len(body) > maxArticleHTMLSize {
		return "", fmt.Errorf("article body exceeds limit of %d bytes", maxArticleHTMLSize)
	}
	return string(body), nil
}

func processExternalArticleHTML(
	ctx context.Context,
	kbID string,
	sourceURL string,
	rawHTML string,
	format string,
	upload remoteImageUploader,
) (*domain.KenFutImportArticleResp, error) {
	doc, err := html.Parse(strings.NewReader(rawHTML))
	if err != nil {
		return nil, fmt.Errorf("failed to parse article html: %w", err)
	}

	baseURL, _ := url.Parse(sourceURL)
	if baseURL != nil {
		baseURL.User = nil
	}
	title := extractArticleTitle(doc)
	summary := extractArticleSummary(doc)
	coverCandidate := resolveArticleURL(baseURL, extractArticleCover(doc))

	// raw_html 模式保留完整样式与自定义排版结构，仅并发转存外链图片（含 srcset）并替换地址。
	if format == "raw_html" {
		lowerRaw := strings.ToLower(strings.TrimSpace(rawHTML))
		isFullDoc := strings.Contains(lowerRaw, "<html") || strings.Contains(lowerRaw, "<!doctype")

		var parseTarget *html.Node
		if isFullDoc {
			parseTarget = doc
		} else {
			wrapped := "<!DOCTYPE html><html><head></head><body><div data-kfw-import-root=\"1\">" + rawHTML + "</div></body></html>"
			fragDoc, fragErr := html.Parse(strings.NewReader(wrapped))
			if fragErr != nil {
				return nil, fmt.Errorf("failed to parse raw html fragment: %w", fragErr)
			}
			parseTarget = findElementByAttr(fragDoc, "data-kfw-import-root", "1")
			if parseTarget == nil {
				parseTarget = doc
			}
		}

		imageURLs := collectRawHTMLRemoteImageURLs(parseTarget, baseURL)
		if coverCandidate != "" && isRemoteHTTPURL(coverCandidate) {
			imageURLs = appendUniqueString(imageURLs, coverCandidate)
		}
		uploadedMap, failedImages := rehostArticleImages(ctx, kbID, sourceURL, imageURLs, upload)
		rewriteRawHTMLImageNodes(parseTarget, baseURL, uploadedMap)

		var buf bytes.Buffer
		if isFullDoc {
			if err := html.Render(&buf, parseTarget); err != nil {
				return nil, fmt.Errorf("failed to render raw html: %w", err)
			}
		} else {
			for child := parseTarget.FirstChild; child != nil; child = child.NextSibling {
				if err := html.Render(&buf, child); err != nil {
					return nil, fmt.Errorf("failed to render raw html fragment: %w", err)
				}
			}
		}

		coverURL := sanitizeArticleCoverURL(coverCandidate)
		if localized, ok := uploadedMap[coverCandidate]; ok {
			coverURL = localized
		}
		return &domain.KenFutImportArticleResp{
			Title:          title,
			Summary:        summary,
			CoverURL:       coverURL,
			Content:        strings.TrimSpace(buf.String()),
			ContentType:    domain.ContentTypeRawHTML,
			ImportedImages: len(uploadedMap),
			FailedImages:   failedImages,
		}, nil
	}

	contentRoot := findArticleContentRoot(doc)
	if contentRoot == nil {
		return nil, errors.New("article content is empty")
	}

	stripNoiseNodes(contentRoot)

	// 收集需要转存的远程图片（包含封面与正文图片），去重后并发转存。
	imageURLs := collectRemoteImageURLs(contentRoot, baseURL)
	if coverCandidate != "" && isRemoteHTTPURL(coverCandidate) {
		imageURLs = appendUniqueString(imageURLs, coverCandidate)
	}

	uploadedMap, failedImages := rehostArticleImages(ctx, kbID, sourceURL, imageURLs, upload)
	rewriteImageNodes(contentRoot, baseURL, uploadedMap)
	rewriteLinkNodes(contentRoot, baseURL)

	var buf bytes.Buffer
	for child := contentRoot.FirstChild; child != nil; child = child.NextSibling {
		if err := html.Render(&buf, child); err != nil {
			return nil, fmt.Errorf("failed to render cleaned html: %w", err)
		}
	}

	cleanedHTML := strings.TrimSpace(articleSanitizePolicy().Sanitize(buf.String()))
	content := cleanedHTML
	contentType := "html"
	if format == "markdown" {
		md, err := htmltomarkdown.ConvertString(cleanedHTML)
		if err != nil {
			return nil, fmt.Errorf("failed to convert article to markdown: %w", err)
		}
		content = strings.TrimSpace(md)
		contentType = "md"
	}

	coverURL := sanitizeArticleCoverURL(coverCandidate)
	if localized, ok := uploadedMap[coverCandidate]; ok {
		coverURL = localized
	}

	return &domain.KenFutImportArticleResp{
		Title:          title,
		Summary:        summary,
		CoverURL:       coverURL,
		Content:        content,
		ContentType:    contentType,
		ImportedImages: len(uploadedMap),
		FailedImages:   failedImages,
	}, nil
}

func articleSanitizePolicy() *bluemonday.Policy {
	p := bluemonday.NewPolicy()
	p.AllowElements(
		"h1", "h2", "h3", "h4", "h5", "h6",
		"p", "br", "hr", "blockquote", "pre", "code",
		"strong", "b", "em", "i", "u", "s", "del",
		"ul", "ol", "li",
		"table", "thead", "tbody", "tfoot", "tr", "th", "td",
		"figure", "figcaption",
	)
	p.AllowAttrs("href", "title").OnElements("a")
	p.AllowURLSchemes("http", "https", "mailto")
	p.AllowRelativeURLs(true)
	p.AllowAttrs("src", "alt", "title").OnElements("img")
	p.AllowAttrs("src", "poster", "controls", "playsinline", "preload").OnElements("video")
	p.AllowAttrs("src", "type").OnElements("source")
	return p
}

func extractArticleTitle(root *html.Node) string {
	if node := findElementByID(root, "activity-name"); node != nil {
		if text := collapseWhitespace(extractText(node)); text != "" {
			return text
		}
	}
	if meta := findMetaContent(root, "property", "og:title"); meta != "" {
		return collapseWhitespace(meta)
	}
	if h1 := findFirstElement(root, "h1"); h1 != nil {
		if text := collapseWhitespace(extractText(h1)); text != "" {
			return text
		}
	}
	if title := findFirstElement(root, "title"); title != nil {
		return collapseWhitespace(extractText(title))
	}
	return ""
}

func extractArticleSummary(root *html.Node) string {
	if meta := findMetaContent(root, "property", "og:description"); meta != "" {
		return collapseWhitespace(meta)
	}
	if meta := findMetaContent(root, "name", "description"); meta != "" {
		return collapseWhitespace(meta)
	}
	return ""
}

func extractArticleCover(root *html.Node) string {
	if meta := findMetaContent(root, "property", "og:image"); meta != "" {
		return strings.TrimSpace(meta)
	}
	return ""
}

func findArticleContentRoot(root *html.Node) *html.Node {
	if wx := findElementByID(root, "js_content"); wx != nil {
		return wx
	}
	if article := findFirstElement(root, "article"); article != nil {
		return article
	}
	if mainEl := findFirstElement(root, "main"); mainEl != nil {
		return mainEl
	}
	if body := findFirstElement(root, "body"); body != nil {
		return body
	}
	return root
}

func stripNoiseNodes(node *html.Node) {
	for child := node.FirstChild; child != nil; {
		next := child.NextSibling
		if child.Type == html.CommentNode {
			node.RemoveChild(child)
			child = next
			continue
		}
		if child.Type == html.ElementNode {
			tag := strings.ToLower(child.Data)
			if tag == "script" || tag == "style" || tag == "noscript" || tag == "svg" || tag == "form" || tag == "button" {
				node.RemoveChild(child)
				child = next
				continue
			}
			style := strings.ToLower(strings.ReplaceAll(getAttr(child, "style"), " ", ""))
			if strings.Contains(style, "display:none") || strings.Contains(style, "visibility:hidden") {
				node.RemoveChild(child)
				child = next
				continue
			}
			id := strings.ToLower(getAttr(child, "id"))
			if id == "js_pc_qr_code" || id == "js_tags" || id == "content_bottom_area" {
				node.RemoveChild(child)
				child = next
				continue
			}
		}
		stripNoiseNodes(child)
		child = next
	}
}

func collectRemoteImageURLs(root *html.Node, baseURL *url.URL) []string {
	var result []string
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if n.Type == html.ElementNode && strings.EqualFold(n.Data, "img") {
			raw := preferredImageSource(n)
			resolved := resolveArticleURL(baseURL, raw)
			if isRemoteHTTPURL(resolved) {
				result = appendUniqueString(result, resolved)
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(root)
	return result
}

func rewriteImageNodes(root *html.Node, baseURL *url.URL, uploaded map[string]string) {
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if n.Type == html.ElementNode && strings.EqualFold(n.Data, "img") {
			raw := preferredImageSource(n)
			resolved := resolveArticleURL(baseURL, raw)
			finalSrc := resolved
			if localized, ok := uploaded[resolved]; ok {
				finalSrc = localized
			}
			alt := strings.TrimSpace(getAttr(n, "alt"))
			title := strings.TrimSpace(getAttr(n, "title"))
			n.Attr = []html.Attribute{{Key: "src", Val: finalSrc}}
			if alt != "" {
				n.Attr = append(n.Attr, html.Attribute{Key: "alt", Val: alt})
			}
			if title != "" {
				n.Attr = append(n.Attr, html.Attribute{Key: "title", Val: title})
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(root)
}

func rewriteLinkNodes(root *html.Node, baseURL *url.URL) {
	if baseURL == nil || !baseURL.IsAbs() {
		return
	}
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if n.Type == html.ElementNode && strings.EqualFold(n.Data, "a") {
			for i := range n.Attr {
				if !strings.EqualFold(n.Attr[i].Key, "href") {
					continue
				}
				raw := strings.TrimSpace(n.Attr[i].Val)
				if raw == "" || strings.HasPrefix(raw, "#") || strings.HasPrefix(strings.ToLower(raw), "mailto:") {
					continue
				}
				n.Attr[i].Val = resolveArticleURL(baseURL, raw)
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(root)
}

func rehostArticleImages(
	ctx context.Context,
	kbID string,
	sourceURL string,
	imageURLs []string,
	upload remoteImageUploader,
) (map[string]string, []string) {
	uploaded := make(map[string]string, len(imageURLs))
	failed := []string{}
	if len(imageURLs) == 0 || upload == nil {
		return uploaded, failed
	}

	targets := imageURLs
	if len(targets) > maxImportImageCount {
		failed = append(failed, targets[maxImportImageCount:]...)
		targets = targets[:maxImportImageCount]
	}

	rehostCtx, cancel := context.WithTimeout(ctx, articleRehostTimeout)
	defer cancel()

	jobs := make(chan string, len(targets))
	for _, imgURL := range targets {
		jobs <- imgURL
	}
	close(jobs)

	workerCount := maxImportImageWorkers
	if len(targets) < workerCount {
		workerCount = len(targets)
	}

	var mu sync.Mutex
	var wg sync.WaitGroup
	for range workerCount {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for target := range jobs {
				if rehostCtx.Err() != nil {
					mu.Lock()
					failed = append(failed, target)
					mu.Unlock()
					continue
				}
				referer := imageRefererForURL(target, sourceURL)
				key, err := upload(rehostCtx, kbID, target, referer)
				mu.Lock()
				if err != nil {
					failed = append(failed, target)
				} else {
					uploaded[target] = "/static-file/" + strings.TrimPrefix(key, "/")
				}
				mu.Unlock()
			}
		}()
	}
	wg.Wait()
	return uploaded, failed
}

func imageRefererForURL(imageURL, sourceURL string) string {
	imgParsed, imgErr := url.Parse(imageURL)
	if imgErr == nil {
		host := strings.ToLower(imgParsed.Hostname())
		if strings.HasSuffix(host, "qpic.cn") || strings.HasSuffix(host, "qlogo.cn") || strings.HasSuffix(host, "weixin.qq.com") {
			return wechatDefaultRefererURL
		}
	}
	if sourceURL == "" {
		return ""
	}
	srcParsed, srcErr := url.Parse(sourceURL)
	if srcErr != nil || srcParsed.Scheme == "" || srcParsed.Host == "" {
		return ""
	}
	// 去除用户信息与片段，跨源图片请求只发送来源站点以避免泄露查询参数中的凭据。
	srcParsed.User = nil
	srcParsed.Fragment = ""
	if imgErr == nil && strings.EqualFold(srcParsed.Scheme, imgParsed.Scheme) && strings.EqualFold(srcParsed.Host, imgParsed.Host) {
		srcParsed.RawQuery = ""
		return srcParsed.String()
	}
	return srcParsed.Scheme + "://" + srcParsed.Host + "/"
}

func preferredImageSource(img *html.Node) string {
	for _, key := range []string{"data-src", "data-original", "data-actualsrc", "src"} {
		if val := strings.TrimSpace(getAttr(img, key)); val != "" && !strings.HasPrefix(strings.ToLower(val), "data:") {
			return val
		}
	}
	return ""
}

func resolveArticleURL(baseURL *url.URL, raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}
	if strings.HasPrefix(trimmed, "//") {
		return "https:" + trimmed
	}
	parsed, err := url.Parse(trimmed)
	if err != nil {
		return trimmed
	}
	if parsed.IsAbs() {
		return parsed.String()
	}
	if baseURL != nil {
		return baseURL.ResolveReference(parsed).String()
	}
	return trimmed
}

func isRemoteHTTPURL(raw string) bool {
	parsed, err := url.Parse(raw)
	if err != nil {
		return false
	}
	scheme := strings.ToLower(parsed.Scheme)
	return (scheme == "http" || scheme == "https") && parsed.Host != ""
}

func findElementByAttr(n *html.Node, key, val string) *html.Node {
	if n.Type == html.ElementNode {
		for _, attr := range n.Attr {
			if attr.Key == key && attr.Val == val {
				return n
			}
		}
	}
	for c := n.FirstChild; c != nil; c = c.NextSibling {
		if found := findElementByAttr(c, key, val); found != nil {
			return found
		}
	}
	return nil
}

func collectRawHTMLRemoteImageURLs(root *html.Node, baseURL *url.URL) []string {
	urls := collectRemoteImageURLs(root, baseURL)
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if n.Type == html.ElementNode && (strings.EqualFold(n.Data, "img") || strings.EqualFold(n.Data, "source")) {
			if srcset := strings.TrimSpace(getAttr(n, "srcset")); srcset != "" {
				for _, entry := range parseSrcsetEntries(srcset) {
					resolved := resolveArticleURL(baseURL, entry.url)
					if isRemoteHTTPURL(resolved) {
						urls = appendUniqueString(urls, resolved)
					}
				}
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(root)
	return urls
}

type srcsetEntry struct {
	url        string
	descriptor string
}

func parseSrcsetEntries(srcset string) []srcsetEntry {
	var entries []srcsetEntry
	for _, part := range strings.Split(srcset, ",") {
		fields := strings.Fields(strings.TrimSpace(part))
		if len(fields) == 0 {
			continue
		}
		entry := srcsetEntry{url: fields[0]}
		if len(fields) > 1 {
			entry.descriptor = strings.Join(fields[1:], " ")
		}
		entries = append(entries, entry)
	}
	return entries
}

func rewriteSrcsetValue(srcset string, baseURL *url.URL, uploaded map[string]string) string {
	entries := parseSrcsetEntries(srcset)
	if len(entries) == 0 {
		return srcset
	}
	rebuilt := make([]string, 0, len(entries))
	for _, entry := range entries {
		resolved := resolveArticleURL(baseURL, entry.url)
		finalURL := entry.url
		if localized, ok := uploaded[resolved]; ok {
			finalURL = localized
		}
		if entry.descriptor != "" {
			rebuilt = append(rebuilt, finalURL+" "+entry.descriptor)
		} else {
			rebuilt = append(rebuilt, finalURL)
		}
	}
	return strings.Join(rebuilt, ", ")
}

// rewriteRawHTMLImageNodes 仅更新图片 src/srcset 为转存后的本地地址，保留 class/style 等全部自定义属性。
func rewriteRawHTMLImageNodes(root *html.Node, baseURL *url.URL, uploaded map[string]string) {
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if n.Type == html.ElementNode && strings.EqualFold(n.Data, "img") {
			src := resolveArticleURL(baseURL, preferredImageSource(n))
			finalSrc := src
			if localized, ok := uploaded[src]; ok {
				finalSrc = localized
			}
			attrs := make([]html.Attribute, 0, len(n.Attr)+1)
			hasSrc := false
			for _, attr := range n.Attr {
				key := strings.ToLower(attr.Key)
				switch key {
				case "data-src", "data-original", "data-actualsrc":
					continue
				case "src":
					if finalSrc != "" {
						attrs = append(attrs, html.Attribute{Key: "src", Val: finalSrc})
					} else {
						attrs = append(attrs, attr)
					}
					hasSrc = true
				case "srcset":
					attrs = append(attrs, html.Attribute{
						Key: attr.Key,
						Val: rewriteSrcsetValue(attr.Val, baseURL, uploaded),
					})
				default:
					attrs = append(attrs, attr)
				}
			}
			if !hasSrc && finalSrc != "" {
				attrs = append(attrs, html.Attribute{Key: "src", Val: finalSrc})
			}
			n.Attr = attrs
		} else if n.Type == html.ElementNode && strings.EqualFold(n.Data, "source") {
			for i := range n.Attr {
				if strings.EqualFold(n.Attr[i].Key, "srcset") {
					n.Attr[i].Val = rewriteSrcsetValue(n.Attr[i].Val, baseURL, uploaded)
				}
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(root)
}

func findElementByID(root *html.Node, id string) *html.Node {
	var found *html.Node
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if found != nil {
			return
		}
		if n.Type == html.ElementNode && getAttr(n, "id") == id {
			found = n
			return
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(root)
	return found
}

func findFirstElement(root *html.Node, tag string) *html.Node {
	var found *html.Node
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if found != nil {
			return
		}
		if n.Type == html.ElementNode && strings.EqualFold(n.Data, tag) {
			found = n
			return
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(root)
	return found
}

func findMetaContent(root *html.Node, attrKey, attrVal string) string {
	var found string
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if found != "" {
			return
		}
		if n.Type == html.ElementNode && strings.EqualFold(n.Data, "meta") && strings.EqualFold(getAttr(n, attrKey), attrVal) {
			found = strings.TrimSpace(getAttr(n, "content"))
			return
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(root)
	return found
}

func extractText(node *html.Node) string {
	var b strings.Builder
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if n.Type == html.TextNode {
			b.WriteString(n.Data)
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(node)
	return b.String()
}

func getAttr(node *html.Node, key string) string {
	for _, a := range node.Attr {
		if strings.EqualFold(a.Key, key) {
			return a.Val
		}
	}
	return ""
}

func collapseWhitespace(s string) string {
	return strings.Join(strings.Fields(s), " ")
}

func appendUniqueString(items []string, val string) []string {
	for _, item := range items {
		if item == val {
			return items
		}
	}
	return append(items, val)
}

func sanitizeArticleCoverURL(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}
	if strings.HasPrefix(trimmed, "/static-file/") {
		return trimmed
	}
	if isRemoteHTTPURL(trimmed) {
		return trimmed
	}
	return ""
}
