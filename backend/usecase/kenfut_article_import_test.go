package usecase

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"

	"github.com/chaitin/panda-wiki/domain"
)

func TestProcessExternalArticleHTMLWeChatCleanupAndRehost(t *testing.T) {
	rawHTML := `<!doctype html>
<html>
<head>
  <meta property="og:description" content="一篇微信教程摘要" />
  <meta property="og:image" content="https://mmbiz.qpic.cn/mmbiz_png/cover/0?wx_fmt=png" />
</head>
<body>
  <h1 id="activity-name">  微信图文实战指南  </h1>
  <div id="js_content" style="visibility: visible;">
    <section style="color: red; font-size: 15px; background: yellow;">
      <p style="margin: 12px;">第一段正文，带<strong>加粗</strong>。</p>
      <img data-src="https://mmbiz.qpic.cn/mmbiz_png/pic1/0?wx_fmt=png" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style="width: 100%;" alt="示例图" />
      <p style="display: none;">隐藏的干扰文本</p>
      <div id="js_pc_qr_code">扫码关注公众号</div>
      <script>alert('xss')</script>
    </section>
  </div>
</body>
</html>`

	var referersMu sync.Mutex
	referers := map[string]string{}
	uploader := func(_ context.Context, kbID, imageURL, referer string) (string, error) {
		if kbID != "kb-1" {
			t.Errorf("unexpected kbID: %s", kbID)
			return "", errors.New("unexpected kbID")
		}
		referersMu.Lock()
		referers[imageURL] = referer
		referersMu.Unlock()
		if strings.Contains(imageURL, "cover") {
			return "kb-1/cover-local.png", nil
		}
		return "kb-1/pic1-local.png", nil
	}

	resp, err := processExternalArticleHTML(
		context.Background(),
		"kb-1",
		"https://mp.weixin.qq.com/s/demo",
		rawHTML,
		"markdown",
		uploader,
	)
	if err != nil {
		t.Fatalf("processExternalArticleHTML failed: %v", err)
	}
	if resp.Title != "微信图文实战指南" {
		t.Fatalf("unexpected title: %q", resp.Title)
	}
	if resp.Summary != "一篇微信教程摘要" {
		t.Fatalf("unexpected summary: %q", resp.Summary)
	}
	if resp.CoverURL != "/static-file/kb-1/cover-local.png" {
		t.Fatalf("unexpected cover url: %q", resp.CoverURL)
	}
	if resp.ImportedImages != 2 || len(resp.FailedImages) != 0 {
		t.Fatalf("unexpected image stats: imported=%d failed=%v", resp.ImportedImages, resp.FailedImages)
	}
	if referers["https://mmbiz.qpic.cn/mmbiz_png/pic1/0?wx_fmt=png"] != wechatDefaultRefererURL {
		t.Fatalf("expected wechat referer, got %q", referers["https://mmbiz.qpic.cn/mmbiz_png/pic1/0?wx_fmt=png"])
	}
	if !strings.Contains(resp.Content, "/static-file/kb-1/pic1-local.png") {
		t.Fatalf("expected rehosted image url in markdown, got: %s", resp.Content)
	}
	if strings.Contains(resp.Content, "隐藏的干扰文本") || strings.Contains(resp.Content, "扫码关注") || strings.Contains(resp.Content, "alert") {
		t.Fatalf("expected noise nodes to be stripped, got: %s", resp.Content)
	}
}

func TestProcessExternalArticleHTMLPartialImageFailureAndHTMLOutput(t *testing.T) {
	rawHTML := `<article>
  <h2>功能介绍</h2>
  <p style="font-family: Comic Sans;">支持清晰排版。</p>
  <img src="https://cdn.example.test/ok.png" alt="ok" />
  <img src="https://cdn.example.test/fail.png" alt="fail" />
</article>`

	uploader := func(_ context.Context, _, imageURL, _ string) (string, error) {
		if strings.Contains(imageURL, "fail.png") {
			return "", errors.New("403 forbidden")
		}
		return "kb-2/ok.png", nil
	}

	resp, err := processExternalArticleHTML(
		context.Background(),
		"kb-2",
		"https://blog.example.test/post-1",
		rawHTML,
		"html",
		uploader,
	)
	if err != nil {
		t.Fatalf("processExternalArticleHTML failed: %v", err)
	}
	if resp.ContentType != "html" {
		t.Fatalf("expected html content_type, got %q", resp.ContentType)
	}
	if resp.ImportedImages != 1 || len(resp.FailedImages) != 1 {
		t.Fatalf("expected 1 imported and 1 failed image, got %d / %v", resp.ImportedImages, resp.FailedImages)
	}
	if strings.Contains(resp.Content, "font-family") || strings.Contains(resp.Content, "style=") {
		t.Fatalf("expected inline styles to be removed, got: %s", resp.Content)
	}
	if !strings.Contains(resp.Content, "/static-file/kb-2/ok.png") {
		t.Fatalf("expected localized image url, got: %s", resp.Content)
	}
}

func TestImageRefererSanitizesCrossOriginCredentialsAndResolvesRelativeLinks(t *testing.T) {
	sourceURL := "https://user:secret@docs.example.test/zh/blog/post-1?token=abc#sec"
	crossImg := "https://cdn.other.test/img.png"
	sameImg := "https://docs.example.test/assets/a.png"

	if got := imageRefererForURL(crossImg, sourceURL); got != "https://docs.example.test/" {
		t.Fatalf("expected origin-only cross-origin referer, got %q", got)
	}
	if got := imageRefererForURL(sameImg, sourceURL); got != "https://docs.example.test/zh/blog/post-1" {
		t.Fatalf("expected sanitized same-origin referer without query/user/fragment, got %q", got)
	}

	rawHTML := `<article><p><a href="../guide">指南</a> <a href="/docs/start">开始</a> <a href="#top">顶部</a></p></article>`
	resp, err := processExternalArticleHTML(context.Background(), "kb-3", sourceURL, rawHTML, "html", nil)
	if err != nil {
		t.Fatalf("processExternalArticleHTML failed: %v", err)
	}
	if !strings.Contains(resp.Content, `href="https://user:secret@docs.example.test/zh/guide"`) && !strings.Contains(resp.Content, `href="https://docs.example.test/zh/guide"`) {
		t.Fatalf("expected resolved relative link, got: %s", resp.Content)
	}
	if !strings.Contains(resp.Content, `/docs/start`) || !strings.Contains(resp.Content, `href="#top"`) {
		t.Fatalf("expected resolved root link and preserved hash link, got: %s", resp.Content)
	}
}

func TestProcessExternalArticleRawHTMLPreservesStylesAndRehostsImages(t *testing.T) {
	rawHTML := `<!DOCTYPE html>
<html>
<head>
  <title>新品发布</title>
  <style>.hero { display: grid; gap: 24px; }</style>
</head>
<body>
  <section class="hero">
    <img class="banner" style="border-radius:12px" data-src="https://mmbiz.qpic.cn/mmbiz_png/demo/0" alt="banner">
  </section>
</body>
</html>`

	uploader := func(_ context.Context, kbID, imageURL, _ string) (string, error) {
		return kbID + "/rehosted.png", nil
	}

	resp, err := processExternalArticleHTML(context.Background(), "kb-raw", "", rawHTML, "raw_html", uploader)
	if err != nil {
		t.Fatalf("processExternalArticleHTML(raw_html) failed: %v", err)
	}
	if resp.ContentType != "raw_html" {
		t.Fatalf("expected raw_html content_type, got %q", resp.ContentType)
	}
	if resp.ImportedImages != 1 || len(resp.FailedImages) != 0 {
		t.Fatalf("expected 1 imported image, got %d / %v", resp.ImportedImages, resp.FailedImages)
	}
	if !strings.Contains(resp.Content, ".hero { display: grid; gap: 24px; }") {
		t.Fatalf("expected style block preserved, got: %s", resp.Content)
	}
	if !strings.Contains(resp.Content, `src="/static-file/kb-raw/rehosted.png"`) || !strings.Contains(resp.Content, `class="banner"`) {
		t.Fatalf("expected localized image with preserved class/style, got: %s", resp.Content)
	}
}

func TestProcessExternalArticleRawHTMLFragmentStyleAndSrcset(t *testing.T) {
	rawHTML := `<style>.lead { font-size: 20px; }</style><picture><source srcset="https://cdn.example.test/hero-2x.webp 2x"><img src="https://cdn.example.test/hero.png" srcset="https://cdn.example.test/hero-1x.png 1x, https://cdn.example.test/hero-2x.png 2x"></picture>`
	uploader := func(_ context.Context, kbID, imageURL, _ string) (string, error) {
		parts := strings.Split(imageURL, "/")
		return kbID + "/" + parts[len(parts)-1], nil
	}
	resp, err := processExternalArticleHTML(context.Background(), "kb-frag", "", rawHTML, "raw_html", uploader)
	if err != nil {
		t.Fatalf("processExternalArticleHTML(fragment) failed: %v", err)
	}
	if !strings.Contains(resp.Content, "<style>.lead { font-size: 20px; }</style>") {
		t.Fatalf("expected leading style preserved in fragment, got: %s", resp.Content)
	}
	if !strings.Contains(resp.Content, `/static-file/kb-frag/hero-2x.webp 2x`) ||
		!strings.Contains(resp.Content, `/static-file/kb-frag/hero-1x.png 1x, /static-file/kb-frag/hero-2x.png 2x`) {
		t.Fatalf("expected srcset entries localized with descriptors, got: %s", resp.Content)
	}
}

func TestImportExternalArticleInlineHTMLSizeLimit(t *testing.T) {
	u := &FileUsecase{}
	oversized := strings.Repeat("a", maxArticleHTMLSize+1)
	_, err := u.ImportExternalArticle(context.Background(), domain.KenFutImportArticleReq{
		KBID:   "kb-limit",
		HTML:   oversized,
		Format: "raw_html",
	})
	if err == nil || !strings.Contains(err.Error(), "exceeds limit") {
		t.Fatalf("expected inline HTML size limit error, got: %v", err)
	}
}
