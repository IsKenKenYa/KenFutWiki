package utils

import (
	"bytes"
	"strings"

	"golang.org/x/net/html"
)

// SanitizeRawHTMLNoScripts 移除自定义 HTML 中的脚本、内联事件与危险协议，完整保留样式与排版结构。
func SanitizeRawHTMLNoScripts(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}
	lower := strings.ToLower(trimmed)
	isFullDocument := strings.Contains(lower, "<html") || strings.Contains(lower, "<!doctype")

	if isFullDocument {
		doc, err := html.Parse(strings.NewReader(raw))
		if err != nil {
			return ""
		}
		sanitizeRawHTMLNode(doc)
		var buf bytes.Buffer
		if err := html.Render(&buf, doc); err != nil {
			return ""
		}
		return buf.String()
	}

	// HTML 片段包裹在临时容器内解析，避免 html.Parse 补全多余的 <html>/<head>/<body>
	wrapped := "<!DOCTYPE html><html><head></head><body><div data-kfw-root=\"1\">" + raw + "</div></body></html>"
	doc, err := html.Parse(strings.NewReader(wrapped))
	if err != nil {
		return ""
	}
	root := findRawHTMLRoot(doc)
	if root == nil {
		return ""
	}
	sanitizeRawHTMLNode(root)
	var buf bytes.Buffer
	for child := root.FirstChild; child != nil; child = child.NextSibling {
		if err := html.Render(&buf, child); err != nil {
			return ""
		}
	}
	return buf.String()
}

func findRawHTMLRoot(n *html.Node) *html.Node {
	if n.Type == html.ElementNode && n.Data == "div" {
		for _, attr := range n.Attr {
			if attr.Key == "data-kfw-root" && attr.Val == "1" {
				return n
			}
		}
	}
	for child := n.FirstChild; child != nil; child = child.NextSibling {
		if found := findRawHTMLRoot(child); found != nil {
			return found
		}
	}
	return nil
}

func sanitizeRawHTMLNode(n *html.Node) {
	var next *html.Node
	for child := n.FirstChild; child != nil; child = next {
		next = child.NextSibling
		if child.Type == html.ElementNode {
			tag := strings.ToLower(child.Data)
			if isBlockedRawHTMLTag(tag) || isDangerousMetaTag(child, tag) {
				n.RemoveChild(child)
				continue
			}
			sanitizeRawHTMLAttrs(child)
		}
		sanitizeRawHTMLNode(child)
	}
}

func isBlockedRawHTMLTag(tag string) bool {
	switch tag {
	case "script", "object", "embed", "applet", "base":
		return true
	default:
		return false
	}
}

func isDangerousMetaTag(n *html.Node, tag string) bool {
	if tag != "meta" {
		return false
	}
	for _, attr := range n.Attr {
		key := strings.ToLower(strings.TrimSpace(attr.Key))
		val := strings.ToLower(strings.TrimSpace(attr.Val))
		if key == "http-equiv" && (val == "refresh" || val == "content-security-policy") {
			return true
		}
	}
	return false
}

func sanitizeRawHTMLAttrs(n *html.Node) {
	tag := strings.ToLower(n.Data)
	filtered := make([]html.Attribute, 0, len(n.Attr))
	for _, attr := range n.Attr {
		key := strings.ToLower(strings.TrimSpace(attr.Key))
		if strings.HasPrefix(key, "on") {
			continue
		}
		if tag == "iframe" && key == "srcdoc" {
			// 递归清洗嵌套 iframe 的 srcdoc，防止通过嵌套文档绕过脚本剥离
			filtered = append(filtered, html.Attribute{
				Namespace: attr.Namespace,
				Key:       attr.Key,
				Val:       SanitizeRawHTMLNoScripts(attr.Val),
			})
			continue
		}
		if isURLAttr(key) && isDangerousURLScheme(attr.Val) {
			continue
		}
		filtered = append(filtered, attr)
	}
	n.Attr = filtered
}

func isURLAttr(key string) bool {
	switch key {
	case "href", "src", "action", "formaction", "xlink:href", "poster", "data":
		return true
	default:
		return false
	}
}

func isDangerousURLScheme(val string) bool {
	// 去除空白与控制字符，防止通过换行或制表符绕过协议前缀检查
	var cleaned strings.Builder
	for _, r := range val {
		if r <= 0x20 {
			continue
		}
		cleaned.WriteRune(r)
	}
	normalized := strings.ToLower(cleaned.String())
	return strings.HasPrefix(normalized, "javascript:") ||
		strings.HasPrefix(normalized, "vbscript:") ||
		strings.HasPrefix(normalized, "data:text/html")
}

func isBlockBoundaryTag(tag string) bool {
	switch tag {
	case "p", "div", "section", "article", "header", "footer", "nav", "main", "aside",
		"h1", "h2", "h3", "h4", "h5", "h6",
		"ul", "ol", "li", "dl", "dt", "dd",
		"table", "thead", "tbody", "tfoot", "tr", "td", "th",
		"blockquote", "pre", "figure", "figcaption", "br", "hr", "title":
		return true
	default:
		return false
	}
}

// ExtractPlainTextFromHTML 从完整或片段 HTML 中提取可见纯文本，跳过 style/script/svg 等非正文节点，
// 仅在块级元素边界插入空格，保留行内标签分隔的连续搜索词。
func ExtractPlainTextFromHTML(raw string) string {
	if strings.TrimSpace(raw) == "" {
		return ""
	}
	doc, err := html.Parse(strings.NewReader(raw))
	if err != nil {
		return ""
	}
	var sb strings.Builder
	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if n.Type == html.ElementNode {
			tag := strings.ToLower(n.Data)
			switch tag {
			case "script", "style", "noscript", "template", "svg":
				return
			}
			isBlock := isBlockBoundaryTag(tag)
			if isBlock {
				sb.WriteByte(' ')
			}
			for child := n.FirstChild; child != nil; child = child.NextSibling {
				walk(child)
			}
			if isBlock {
				sb.WriteByte(' ')
			}
			return
		}
		if n.Type == html.TextNode {
			sb.WriteString(n.Data)
		}
		for child := n.FirstChild; child != nil; child = child.NextSibling {
			walk(child)
		}
	}
	walk(doc)
	return strings.Join(strings.Fields(sb.String()), " ")
}
