package share

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"github.com/mark3labs/mcp-go/mcp"
	"github.com/mark3labs/mcp-go/server"

	"github.com/chaitin/panda-wiki/domain"
)

func (h *MCPServerHandler) registerContentOpsTools(s *server.MCPServer) {
	s.AddTool(newTool("get_content_metadata",
		mcp.WithDescription("Read draft content metadata (channel, slug, cover, category, tags, featured, article_style, raw_html display options, related pages, and CTAs) for a document or article."),
		mcp.WithString("node_id", mcp.Required(), mcp.Description("Document or article ID")),
		mcp.WithReadOnlyHintAnnotation(true),
	), h.getContentMetadata)

	s.AddTool(newTool("update_content_metadata",
		mcp.WithDescription("Partially update draft content metadata without overwriting omitted fields. Call publish_docs afterward to make changes live."),
		mcp.WithString("node_id", mcp.Required(), mcp.Description("Document or article ID")),
		mcp.WithString("channel", mcp.Description("docs, article, or both")),
		mcp.WithString("slug", mcp.Description("Article URL slug (/blog/<slug>)")),
		mcp.WithString("cover_url", mcp.Description("Cover image URL")),
		mcp.WithString("author_name", mcp.Description("Public author byline")),
		mcp.WithString("author_avatar", mcp.Description("Author avatar URL")),
		mcp.WithString("display_date", mcp.Description("Display publish date in RFC3339, or empty string to clear")),
		mcp.WithString("category", mcp.Description("Primary category")),
		mcp.WithArray("tags", mcp.WithStringItems(), mcp.Description("Tags list (replaces existing tags when provided)")),
		mcp.WithBoolean("featured", mcp.Description("Whether featured in the article channel")),
		mcp.WithNumber("featured_order", mcp.Description("Featured sort order (lower appears first)")),
		mcp.WithArray("related_node_ids", mcp.WithStringItems(), mcp.Description("Manually selected related node IDs")),
		mcp.WithString("ctas_json", mcp.Description("JSON array of up to 2 CTA objects matching KenFutCTA schema")),
		mcp.WithString("article_style", mcp.Description("Per-article layout override: empty string (follow site), clean, with_toc, hero, magazine, or narrow")),
		mcp.WithBoolean("raw_html_hide_header", mcp.Description("For raw_html: hide outer page title header (default true)")),
		mcp.WithBoolean("raw_html_full_width", mcp.Description("For raw_html in article channel: full viewport width (100%)")),
		mcp.WithString("raw_html_padding", mcp.Description("For raw_html vertical spacing: compact (default), none (flush), or normal")),
		mcp.WithString("idempotency_key", mcp.Description("Optional idempotency key")),
		mcp.WithIdempotentHintAnnotation(true),
	), h.updateContentMetadata)

	s.AddTool(newTool("list_articles",
		mcp.WithDescription("List articles and content drafts with channel, category, featured, and search filters, along with existing categories."),
		mcp.WithString("channel", mcp.Description("article (default), only_article, both, docs, or all")),
		mcp.WithString("q", mcp.Description("Keyword matched against title, slug, or category")),
		mcp.WithString("category", mcp.Description("Filter by primary category")),
		mcp.WithBoolean("featured", mcp.Description("Only return featured articles when true")),
		mcp.WithNumber("page", mcp.Description("Page number, default 1")),
		mcp.WithNumber("page_size", mcp.Description("Page size, default 20, max 100")),
		mcp.WithReadOnlyHintAnnotation(true),
	), h.listArticles)

	s.AddTool(newTool("create_folder",
		mcp.WithDescription("Create a folder in a navigation section."),
		mcp.WithString("nav_id", mcp.Required(), mcp.Description("Navigation ID")),
		mcp.WithString("parent_id", mcp.Description("Optional parent folder ID")),
		mcp.WithString("name", mcp.Required(), mcp.Description("Folder name")),
		mcp.WithString("emoji", mcp.Description("Optional emoji")),
		mcp.WithNumber("position", mcp.Description("Optional position")),
		mcp.WithString("idempotency_key", mcp.Description("Optional idempotency key")),
	), h.createFolder)

	s.AddTool(newTool("import_article",
		mcp.WithDescription("Import an external/WeChat article URL or HTML snippet, rehost remote images to local static storage, and return cleaned content. Use format=raw_html to preserve custom HTML styles while rehosting images."),
		mcp.WithString("url", mcp.Description("External article URL (provide url or html)")),
		mcp.WithString("html", mcp.Description("Raw HTML content (provide url or html)")),
		mcp.WithString("format", mcp.Description("markdown (default), html, or raw_html")),
		mcp.WithOpenWorldHintAnnotation(true),
	), h.importArticle)

	s.AddTool(newTool("get_site_style",
		mcp.WithDescription("Read non-sensitive public site visual style settings (doc_width, blog_list_style, blog_detail_style, doc_style, content_distinction)."),
		mcp.WithReadOnlyHintAnnotation(true),
	), h.getSiteStyle)

	s.AddTool(newTool("update_site_style",
		mcp.WithDescription("Update non-sensitive public site visual style settings. Security settings such as allow_raw_html_scripts cannot be changed via MCP."),
		mcp.WithString("doc_width", mcp.Description("full, wide, or normal")),
		mcp.WithString("blog_list_style", mcp.Description("cards, editorial, list, or masonry")),
		mcp.WithString("blog_detail_style", mcp.Description("clean, with_toc, hero, magazine, or narrow")),
		mcp.WithString("doc_style", mcp.Description("classic or modern")),
		mcp.WithString("content_distinction", mcp.Description("strong, balanced, or unified")),
		mcp.WithIdempotentHintAnnotation(true),
	), h.updateSiteStyle)

	s.AddTool(newTool("list_trash",
		mcp.WithDescription("List soft-deleted documents currently in the recycle bin."),
		mcp.WithReadOnlyHintAnnotation(true),
	), h.listTrash)

	s.AddTool(newTool("restore_from_trash",
		mcp.WithDescription("Restore soft-deleted documents from the recycle bin back into drafts."),
		mcp.WithArray("node_ids", mcp.Required(), mcp.WithStringItems(), mcp.Description("Document IDs to restore")),
		mcp.WithIdempotentHintAnnotation(true),
	), h.restoreFromTrash)
}

func (h *MCPServerHandler) getContentMetadata(ctx context.Context, request mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	nodeID, err := request.RequireString("node_id")
	if err != nil {
		return mcpToolError(fmt.Errorf("%w: node_id is required", domain.ErrMCPInvalidArgument))
	}
	authInfo := domain.GetMCPAuthInfo(ctx)
	result, err := h.mcpUsecase.GetContentMetadata(ctx, authInfo.KBID, nodeID)
	if err != nil {
		return mcpToolError(err)
	}
	return mcp.NewToolResultJSON(result)
}

func (h *MCPServerHandler) updateContentMetadata(ctx context.Context, request mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	nodeID, err := request.RequireString("node_id")
	if err != nil {
		return mcpToolError(fmt.Errorf("%w: node_id is required", domain.ErrMCPInvalidArgument))
	}
	channel, err := optionalString(request, "channel")
	if err != nil {
		return mcpToolError(err)
	}
	slug, err := optionalString(request, "slug")
	if err != nil {
		return mcpToolError(err)
	}
	coverURL, err := optionalString(request, "cover_url")
	if err != nil {
		return mcpToolError(err)
	}
	authorName, err := optionalString(request, "author_name")
	if err != nil {
		return mcpToolError(err)
	}
	authorAvatar, err := optionalString(request, "author_avatar")
	if err != nil {
		return mcpToolError(err)
	}
	displayDate, err := optionalString(request, "display_date")
	if err != nil {
		return mcpToolError(err)
	}
	category, err := optionalString(request, "category")
	if err != nil {
		return mcpToolError(err)
	}
	tags, err := optionalStringSlice(request, "tags")
	if err != nil {
		return mcpToolError(err)
	}
	featured, err := optionalBool(request, "featured")
	if err != nil {
		return mcpToolError(err)
	}
	featuredOrder, err := optionalInt(request, "featured_order")
	if err != nil {
		return mcpToolError(err)
	}
	relatedNodeIDs, err := optionalStringSlice(request, "related_node_ids")
	if err != nil {
		return mcpToolError(err)
	}
	articleStyle, err := optionalString(request, "article_style")
	if err != nil {
		return mcpToolError(err)
	}
	rawHTMLHideHeader, err := optionalBool(request, "raw_html_hide_header")
	if err != nil {
		return mcpToolError(err)
	}
	rawHTMLFullWidth, err := optionalBool(request, "raw_html_full_width")
	if err != nil {
		return mcpToolError(err)
	}
	rawHTMLPadding, err := optionalString(request, "raw_html_padding")
	if err != nil {
		return mcpToolError(err)
	}
	var ctas *[]domain.KenFutCTA
	if ctasJSON, err := optionalString(request, "ctas_json"); err != nil {
		return mcpToolError(err)
	} else if ctasJSON != nil {
		parsed, err := parseMCPCTAsJSON(*ctasJSON)
		if err != nil {
			return mcpToolError(err)
		}
		ctas = &parsed
	}

	authInfo := domain.GetMCPAuthInfo(ctx)
	result, err := h.mcpUsecase.UpdateContentMetadata(ctx, authInfo.KBID, &domain.MCPUpdateContentMetadataReq{
		NodeID:            nodeID,
		Channel:           channel,
		Slug:              slug,
		CoverURL:          coverURL,
		AuthorName:        authorName,
		AuthorAvatar:      authorAvatar,
		DisplayDate:       displayDate,
		Category:          category,
		Tags:              tags,
		Featured:          featured,
		FeaturedOrder:     featuredOrder,
		RelatedNodeIDs:    relatedNodeIDs,
		CTAs:              ctas,
		ArticleStyle:      articleStyle,
		RawHTMLHideHeader: rawHTMLHideHeader,
		RawHTMLFullWidth:  rawHTMLFullWidth,
		RawHTMLPadding:    rawHTMLPadding,
		IdempotencyKey:    request.GetString("idempotency_key", ""),
	})
	if err != nil {
		return mcpToolError(err)
	}
	return mcp.NewToolResultJSON(result)
}

func (h *MCPServerHandler) listArticles(ctx context.Context, request mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	authInfo := domain.GetMCPAuthInfo(ctx)
	result, err := h.mcpUsecase.ListArticles(ctx, authInfo.KBID, domain.KenFutAdminContentListReq{
		Channel:  request.GetString("channel", "article"),
		Query:    request.GetString("q", ""),
		Category: request.GetString("category", ""),
		Featured: request.GetBool("featured", false),
		Page:     request.GetInt("page", 1),
		PageSize: request.GetInt("page_size", 20),
	})
	if err != nil {
		return mcpToolError(err)
	}
	return mcp.NewToolResultJSON(result)
}

func (h *MCPServerHandler) createFolder(ctx context.Context, request mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	navID, err := request.RequireString("nav_id")
	if err != nil {
		return mcpToolError(fmt.Errorf("%w: nav_id is required", domain.ErrMCPInvalidArgument))
	}
	name, err := request.RequireString("name")
	if err != nil {
		return mcpToolError(fmt.Errorf("%w: name is required", domain.ErrMCPInvalidArgument))
	}
	position, err := optionalFloat(request, "position")
	if err != nil {
		return mcpToolError(err)
	}
	authInfo := domain.GetMCPAuthInfo(ctx)
	result, err := h.mcpUsecase.CreateFolder(ctx, authInfo.KBID, &domain.MCPCreateFolderReq{
		NavID:          navID,
		ParentID:       request.GetString("parent_id", ""),
		Name:           name,
		Emoji:          request.GetString("emoji", ""),
		Position:       position,
		IdempotencyKey: request.GetString("idempotency_key", ""),
	})
	if err != nil {
		return mcpToolError(err)
	}
	return mcp.NewToolResultJSON(result)
}

func (h *MCPServerHandler) importArticle(ctx context.Context, request mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	authInfo := domain.GetMCPAuthInfo(ctx)
	result, err := h.mcpUsecase.ImportArticle(ctx, authInfo.KBID, &domain.MCPImportArticleReq{
		URL:    request.GetString("url", ""),
		HTML:   request.GetString("html", ""),
		Format: request.GetString("format", "markdown"),
	})
	if err != nil {
		return mcpToolError(err)
	}
	return mcp.NewToolResultJSON(result)
}

func (h *MCPServerHandler) getSiteStyle(ctx context.Context, _ mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	authInfo := domain.GetMCPAuthInfo(ctx)
	result, err := h.mcpUsecase.GetSiteStyle(ctx, authInfo.KBID)
	if err != nil {
		return mcpToolError(err)
	}
	return mcp.NewToolResultJSON(result)
}

func (h *MCPServerHandler) updateSiteStyle(ctx context.Context, request mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	docWidth, err := optionalString(request, "doc_width")
	if err != nil {
		return mcpToolError(err)
	}
	blogListStyle, err := optionalString(request, "blog_list_style")
	if err != nil {
		return mcpToolError(err)
	}
	blogDetailStyle, err := optionalString(request, "blog_detail_style")
	if err != nil {
		return mcpToolError(err)
	}
	docStyle, err := optionalString(request, "doc_style")
	if err != nil {
		return mcpToolError(err)
	}
	contentDistinction, err := optionalString(request, "content_distinction")
	if err != nil {
		return mcpToolError(err)
	}
	authInfo := domain.GetMCPAuthInfo(ctx)
	result, err := h.mcpUsecase.UpdateSiteStyle(ctx, authInfo.KBID, &domain.MCPUpdateSiteStyleReq{
		DocWidth:           docWidth,
		BlogListStyle:      blogListStyle,
		BlogDetailStyle:    blogDetailStyle,
		DocStyle:           docStyle,
		ContentDistinction: contentDistinction,
	})
	if err != nil {
		return mcpToolError(err)
	}
	return mcp.NewToolResultJSON(result)
}

func (h *MCPServerHandler) listTrash(ctx context.Context, _ mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	authInfo := domain.GetMCPAuthInfo(ctx)
	result, err := h.mcpUsecase.ListTrash(ctx, authInfo.KBID)
	if err != nil {
		return mcpToolError(err)
	}
	return mcp.NewToolResultJSON(map[string]any{"items": result})
}

func (h *MCPServerHandler) restoreFromTrash(ctx context.Context, request mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	nodeIDs, err := request.RequireStringSlice("node_ids")
	if err != nil {
		return mcpToolError(fmt.Errorf("%w: node_ids is required", domain.ErrMCPInvalidArgument))
	}
	authInfo := domain.GetMCPAuthInfo(ctx)
	result, err := h.mcpUsecase.RestoreFromTrash(ctx, authInfo.KBID, &domain.MCPRestoreTrashReq{
		NodeIDs: nodeIDs,
	})
	if err != nil {
		return mcpToolError(err)
	}
	return mcp.NewToolResultJSON(result)
}

func optionalBool(request mcp.CallToolRequest, key string) (*bool, error) {
	args := request.GetArguments()
	raw, ok := args[key]
	if !ok || raw == nil {
		return nil, nil
	}
	value, ok := raw.(bool)
	if !ok {
		return nil, fmt.Errorf("%w: %s must be a boolean", domain.ErrMCPInvalidArgument, key)
	}
	return &value, nil
}

func optionalInt(request mcp.CallToolRequest, key string) (*int, error) {
	args := request.GetArguments()
	raw, ok := args[key]
	if !ok || raw == nil {
		return nil, nil
	}
	switch v := raw.(type) {
	case float64:
		val := int(v)
		return &val, nil
	case int:
		return &v, nil
	default:
		return nil, fmt.Errorf("%w: %s must be a number", domain.ErrMCPInvalidArgument, key)
	}
}

func optionalStringSlice(request mcp.CallToolRequest, key string) (*[]string, error) {
	args := request.GetArguments()
	raw, ok := args[key]
	if !ok || raw == nil {
		return nil, nil
	}
	slice, ok := raw.([]any)
	if !ok {
		return nil, fmt.Errorf("%w: %s must be a string array", domain.ErrMCPInvalidArgument, key)
	}
	result := make([]string, 0, len(slice))
	for _, item := range slice {
		str, ok := item.(string)
		if !ok {
			return nil, fmt.Errorf("%w: %s items must be strings", domain.ErrMCPInvalidArgument, key)
		}
		result = append(result, str)
	}
	return &result, nil
}

func parseMCPCTAsJSON(raw string) ([]domain.KenFutCTA, error) {
	trimmed := strings.TrimSpace(raw)
	if !strings.HasPrefix(trimmed, "[") {
		return nil, fmt.Errorf("%w: ctas_json must be a JSON array", domain.ErrMCPInvalidArgument)
	}
	var parsed []domain.KenFutCTA
	if err := json.Unmarshal([]byte(trimmed), &parsed); err != nil || parsed == nil {
		return nil, fmt.Errorf("%w: ctas_json must be a valid JSON array", domain.ErrMCPInvalidArgument)
	}
	return parsed, nil
}
