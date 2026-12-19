package usecase

import (
	"context"
	"encoding/xml"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/chaitin/panda-wiki/domain"
	"github.com/chaitin/panda-wiki/log"
	"github.com/chaitin/panda-wiki/repo/pg"
)

var ErrPublicIndexDisabled = errors.New("public index disabled for protected knowledge base")

type SitemapUsecase struct {
	nodeUsecase *pg.NodeRepository
	appUsecase  *pg.KnowledgeBaseRepository
	logger      *log.Logger
}

func NewSitemapUsecase(nodeUsecase *pg.NodeRepository, appUsecase *pg.KnowledgeBaseRepository, logger *log.Logger) *SitemapUsecase {
	return &SitemapUsecase{nodeUsecase: nodeUsecase, appUsecase: appUsecase, logger: logger.WithModule("usecase.sitemap")}
}

func (u *SitemapUsecase) GetSitemap(ctx context.Context, kbID string) (string, error) {
	kb, err := u.appUsecase.GetKnowledgeBaseByID(ctx, kbID)
	if err != nil {
		return "", fmt.Errorf("failed to get knowledge base: %w", err)
	}
	if !kb.AccessSettings.AllowAnonymousPublicIndex() {
		return "", ErrPublicIndexDisabled
	}

	nodes, err := u.nodeUsecase.PublicContentSitemapRows(ctx, kbID)
	if err != nil {
		return "", fmt.Errorf("failed to get node release list: %w", err)
	}

	baseURL := strings.TrimRight(kb.AccessSettings.GetBaseUrl(), "/")

	// 译本组：groupID → lang → 该语言版本的规范地址
	alternatesByGroup := map[string]map[string]string{}
	items := make([]domain.KenFutContentItem, 0, len(nodes))
	for _, node := range nodes {
		item := contentItem(node, baseURL)
		items = append(items, item)
		if node.TranslationGroupID == nil {
			continue
		}
		langs, ok := alternatesByGroup[*node.TranslationGroupID]
		if !ok {
			langs = map[string]string{}
			alternatesByGroup[*node.TranslationGroupID] = langs
		}
		langs[node.Lang] = item.CanonicalURL
	}

	sb := strings.Builder{}
	sb.WriteString(`<?xml version="1.0" encoding="UTF-8"?>`)
	sb.WriteString(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">`)

	// 固定页面的语言版本互为 alternate
	now := time.Now()
	pages := []struct{ zh, en string }{
		{zh: baseURL + "/welcome", en: baseURL + "/en/welcome"},
		{zh: baseURL + "/blog", en: baseURL + "/en/blog"},
	}
	for _, page := range pages {
		alternates := map[string]string{domain.DefaultNodeLang: page.zh, "en": page.en}
		writeSitemapURL(&sb, page.zh, now, alternates)
		writeSitemapURL(&sb, page.en, now, alternates)
	}

	// add nodes
	for _, item := range items {
		var alternates map[string]string
		if node := findSitemapRow(nodes, item.ID); node != nil && node.TranslationGroupID != nil {
			if langs, ok := alternatesByGroup[*node.TranslationGroupID]; ok {
				alternates = langs
			}
		}
		writeSitemapURL(&sb, item.CanonicalURL, item.UpdatedAt, alternates)
	}

	sb.WriteString(`</urlset>`)

	return sb.String(), nil
}

func findSitemapRow(rows []pg.KenFutPublishedRow, nodeID string) *pg.KenFutPublishedRow {
	for i := range rows {
		if rows[i].ID == nodeID {
			return &rows[i]
		}
	}
	return nil
}

// writeSitemapURL 输出 <url> 条目；alternates 非空时输出各语言 hreflang（x-default 指向默认语言 zh）
func writeSitemapURL(sb *strings.Builder, location string, updatedAt time.Time, alternates map[string]string) {
	escapedLocation := escapeSitemapLocation(location)
	if len(alternates) > 1 {
		fmt.Fprintf(sb, `<url><loc>%s</loc><lastmod>%s</lastmod>`, escapedLocation, updatedAt.Format(time.DateOnly))
		for lang, href := range alternates {
			fmt.Fprintf(sb, `<xhtml:link rel="alternate" hreflang="%s" href="%s"/>`, lang, escapeSitemapLocation(href))
		}
		if zh, ok := alternates[domain.DefaultNodeLang]; ok {
			fmt.Fprintf(sb, `<xhtml:link rel="alternate" hreflang="x-default" href="%s"/>`, escapeSitemapLocation(zh))
		}
		sb.WriteString(`</url>`)
		return
	}
	fmt.Fprintf(sb, `<url><loc>%s</loc><lastmod>%s</lastmod></url>`, escapedLocation, updatedAt.Format(time.DateOnly))
}

func escapeSitemapLocation(location string) string {
	var escaped strings.Builder
	_ = xml.EscapeText(&escaped, []byte(location))
	return escaped.String()
}

// BuildRobotsTxt 生成公开站标准 robots.txt 内容。
func BuildRobotsTxt(baseURL string) string {
	base := strings.TrimRight(strings.TrimSpace(baseURL), "/")
	var sb strings.Builder
	sb.WriteString("User-agent: *\n")
	sb.WriteString("Allow: /\n")
	sb.WriteString("Disallow: /auth/\n")
	sb.WriteString("Disallow: /editor/\n")
	if base != "" {
		fmt.Fprintf(&sb, "\nSitemap: %s/sitemap.xml\n", base)
	}
	return sb.String()
}

func (u *SitemapUsecase) GetRobotsTxt(ctx context.Context, kbID string) (string, error) {
	kb, err := u.appUsecase.GetKnowledgeBaseByID(ctx, kbID)
	if err != nil {
		return "", fmt.Errorf("failed to get knowledge base: %w", err)
	}
	if !kb.AccessSettings.AllowAnonymousPublicIndex() {
		return "User-agent: *\nDisallow: /\n", nil
	}
	return BuildRobotsTxt(kb.AccessSettings.GetBaseUrl()), nil
}

// BuildLLMsTxt 按 llms.txt 规范生成面向 AI 爬虫与助手的站点内容索引。
func BuildLLMsTxt(kbName, kbDesc, baseURL string, items []domain.KenFutContentItem) string {
	base := strings.TrimRight(strings.TrimSpace(baseURL), "/")
	title := strings.TrimSpace(kbName)
	if title == "" {
		title = "KenFutWiki"
	}
	var sb strings.Builder
	fmt.Fprintf(&sb, "# %s\n\n", title)
	if desc := strings.TrimSpace(kbDesc); desc != "" {
		fmt.Fprintf(&sb, "> %s\n\n", desc)
	}
	if base != "" {
		sb.WriteString("## Site Endpoints\n\n")
		fmt.Fprintf(&sb, "- [Home](%s/welcome)\n", base)
		fmt.Fprintf(&sb, "- [Blog](%s/blog)\n", base)
		fmt.Fprintf(&sb, "- [RSS Feed](%s/rss.xml)\n", base)
		fmt.Fprintf(&sb, "- [Sitemap](%s/sitemap.xml)\n\n", base)
	}
	var articles, docs []domain.KenFutContentItem
	for _, item := range items {
		if item.Channel == "article" || item.Channel == "both" {
			articles = append(articles, item)
		} else {
			docs = append(docs, item)
		}
	}
	writeSection := func(heading string, list []domain.KenFutContentItem) {
		if len(list) == 0 {
			return
		}
		fmt.Fprintf(&sb, "## %s\n\n", heading)
		const maxEntries = 200
		limit := len(list)
		if limit > maxEntries {
			limit = maxEntries
		}
		for _, item := range list[:limit] {
			name := escapeMarkdownLinkLabel(item.Title)
			if name == "" {
				name = escapeMarkdownLinkLabel(item.ID)
			}
			summary := strings.ReplaceAll(strings.TrimSpace(item.Summary), "\n", " ")
			if summary != "" {
				fmt.Fprintf(&sb, "- [%s](%s): %s\n", name, item.CanonicalURL, summary)
			} else {
				fmt.Fprintf(&sb, "- [%s](%s)\n", name, item.CanonicalURL)
			}
		}
		sb.WriteString("\n")
	}
	writeSection("Articles", articles)
	writeSection("Documentation", docs)
	return sb.String()
}

func escapeMarkdownLinkLabel(raw string) string {
	s := strings.ReplaceAll(strings.TrimSpace(raw), "\r", " ")
	s = strings.ReplaceAll(s, "\n", " ")
	s = strings.ReplaceAll(s, `\`, `\\`)
	s = strings.ReplaceAll(s, "[", `\[`)
	s = strings.ReplaceAll(s, "]", `\]`)
	return s
}

func (u *SitemapUsecase) GetLLMsTxt(ctx context.Context, kbID string) (string, error) {
	kb, err := u.appUsecase.GetKnowledgeBaseByID(ctx, kbID)
	if err != nil {
		return "", fmt.Errorf("failed to get knowledge base: %w", err)
	}
	if !kb.AccessSettings.AllowAnonymousPublicIndex() {
		return "", ErrPublicIndexDisabled
	}
	nodes, err := u.nodeUsecase.PublicContentSitemapRows(ctx, kbID)
	if err != nil {
		return "", fmt.Errorf("failed to get node release list: %w", err)
	}
	baseURL := strings.TrimRight(kb.AccessSettings.GetBaseUrl(), "/")
	items := make([]domain.KenFutContentItem, 0, len(nodes))
	for _, node := range nodes {
		items = append(items, contentItem(node, baseURL))
	}
	return BuildLLMsTxt(kb.Name, "", baseURL, items), nil
}
