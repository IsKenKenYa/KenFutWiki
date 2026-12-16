package usecase

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"gorm.io/gorm"

	"github.com/chaitin/panda-wiki/domain"
)

// ApplyContentMetadataPatch 将局部更新请求安全合并到已有内容属性，未传入的字段保持原值。
func ApplyContentMetadataPatch(base domain.KenFutContentMetadata, req *domain.MCPUpdateContentMetadataReq) domain.KenFutContentMetadata {
	merged := base
	merged.NodeID = req.NodeID
	if req.Channel != nil {
		merged.Channel = *req.Channel
	}
	if req.Slug != nil {
		merged.Slug = *req.Slug
	}
	if req.CoverURL != nil {
		merged.CoverURL = *req.CoverURL
	}
	if req.AuthorName != nil {
		merged.AuthorName = *req.AuthorName
	}
	if req.AuthorAvatar != nil {
		merged.AuthorAvatar = *req.AuthorAvatar
	}
	if req.DisplayDate != nil {
		merged.DisplayDate = *req.DisplayDate
	}
	if req.Category != nil {
		merged.Category = *req.Category
	}
	if req.Tags != nil {
		merged.Tags = append([]string{}, (*req.Tags)...)
	}
	if req.Featured != nil {
		merged.Featured = *req.Featured
	}
	if req.FeaturedOrder != nil {
		merged.FeaturedOrder = *req.FeaturedOrder
	}
	if req.RelatedNodeIDs != nil {
		merged.RelatedNodeIDs = append([]string{}, (*req.RelatedNodeIDs)...)
	}
	if req.CTAs != nil {
		merged.CTAs = append([]domain.KenFutCTA{}, (*req.CTAs)...)
	}
	if req.ArticleStyle != nil {
		merged.ArticleStyle = *req.ArticleStyle
	}
	if req.RawHTMLHideHeader != nil {
		val := *req.RawHTMLHideHeader
		merged.RawHTMLHideHeader = &val
	}
	if req.RawHTMLFullWidth != nil {
		merged.RawHTMLFullWidth = *req.RawHTMLFullWidth
	}
	if req.RawHTMLPadding != nil {
		merged.RawHTMLPadding = *req.RawHTMLPadding
	}
	return merged
}

func hasContentMetadataPatchField(req *domain.MCPUpdateContentMetadataReq) bool {
	return req.Channel != nil ||
		req.Slug != nil ||
		req.CoverURL != nil ||
		req.AuthorName != nil ||
		req.AuthorAvatar != nil ||
		req.DisplayDate != nil ||
		req.Category != nil ||
		req.Tags != nil ||
		req.Featured != nil ||
		req.FeaturedOrder != nil ||
		req.RelatedNodeIDs != nil ||
		req.CTAs != nil ||
		req.ArticleStyle != nil ||
		req.RawHTMLHideHeader != nil ||
		req.RawHTMLFullWidth != nil ||
		req.RawHTMLPadding != nil
}

func (u *MCPUsecase) GetContentMetadata(ctx context.Context, kbID, nodeID string) (*domain.KenFutContentMetadata, error) {
	if strings.TrimSpace(nodeID) == "" {
		return nil, fmt.Errorf("%w: node_id is required", domain.ErrMCPInvalidArgument)
	}
	node, err := u.nodeRepo.GetNodeByID(ctx, nodeID)
	if err != nil {
		return nil, err
	}
	if node.KBID != kbID {
		return nil, gorm.ErrRecordNotFound
	}
	if u.kenfutContentRepo == nil {
		def := domain.DefaultKenFutContentMetadata(nodeID)
		return &def, nil
	}
	return u.kenfutContentRepo.GetDraft(ctx, kbID, nodeID)
}

func (u *MCPUsecase) UpdateContentMetadata(ctx context.Context, kbID string, req *domain.MCPUpdateContentMetadataReq) (*domain.KenFutContentMetadata, error) {
	authInfo, err := mcpWriteAuth(ctx)
	if err != nil {
		return nil, err
	}
	if strings.TrimSpace(req.NodeID) == "" {
		return nil, fmt.Errorf("%w: node_id is required", domain.ErrMCPInvalidArgument)
	}
	if !hasContentMetadataPatchField(req) {
		return nil, fmt.Errorf("%w: provide at least one metadata field to update", domain.ErrMCPInvalidArgument)
	}
	if u.kenfutContentRepo == nil {
		return nil, errors.New("content metadata repository is not configured")
	}
	return runMCPIdempotent(ctx, u.mcpRepo, kbID, "update_content_metadata", req.IdempotencyKey, func() (*domain.KenFutContentMetadata, error) {
		node, err := u.nodeRepo.GetNodeByID(ctx, req.NodeID)
		if err != nil {
			return nil, err
		}
		if node.KBID != kbID {
			return nil, gorm.ErrRecordNotFound
		}
		existing, err := u.kenfutContentRepo.GetDraft(ctx, kbID, req.NodeID)
		if err != nil {
			return nil, err
		}
		merged := ApplyContentMetadataPatch(*existing, req)
		if err := NormalizeKenFutContentMetadata(&merged); err != nil {
			return nil, fmt.Errorf("%w: %v", domain.ErrMCPInvalidArgument, err)
		}
		if err := u.kenfutContentRepo.SaveDraft(ctx, kbID, merged, authInfo.UserID); err != nil {
			return nil, err
		}
		return &merged, nil
	})
}

func (u *MCPUsecase) ListArticles(ctx context.Context, kbID string, req domain.KenFutAdminContentListReq) (*domain.KenFutAdminContentListResp, error) {
	if u.kenfutContentUsecase == nil {
		return nil, errors.New("content usecase is not configured")
	}
	req.KBID = kbID
	if req.Channel == "" {
		req.Channel = "article"
	}
	resp, err := u.kenfutContentUsecase.ListAdminDrafts(ctx, req)
	if err != nil {
		if errors.Is(err, ErrInvalidAdminContentQuery) {
			return nil, fmt.Errorf("%w: %v", domain.ErrMCPInvalidArgument, err)
		}
		return nil, err
	}
	return resp, nil
}

func (u *MCPUsecase) CreateFolder(ctx context.Context, kbID string, req *domain.MCPCreateFolderReq) (*map[string]any, error) {
	authInfo, err := mcpWriteAuth(ctx)
	if err != nil {
		return nil, err
	}
	name := strings.TrimSpace(req.Name)
	if name == "" {
		return nil, fmt.Errorf("%w: name is required", domain.ErrMCPInvalidArgument)
	}
	if strings.TrimSpace(req.NavID) == "" {
		return nil, fmt.Errorf("%w: nav_id is required", domain.ErrMCPInvalidArgument)
	}
	return runMCPIdempotent(ctx, u.mcpRepo, kbID, "create_folder", req.IdempotencyKey, func() (*map[string]any, error) {
		if err := u.validateNav(ctx, kbID, req.NavID); err != nil {
			return nil, err
		}
		if req.ParentID != "" {
			parent, err := u.nodeRepo.GetNodeByID(ctx, req.ParentID)
			if err != nil {
				return nil, err
			}
			if parent.KBID != kbID || parent.Type != domain.NodeTypeFolder {
				return nil, fmt.Errorf("%w: parent_id must be a folder in this knowledge base", domain.ErrMCPInvalidArgument)
			}
			if parent.NavId != req.NavID {
				return nil, fmt.Errorf("%w: parent folder belongs to another navigation", domain.ErrMCPInvalidArgument)
			}
		}
		createReq := &domain.CreateNodeReq{
			KBID:     kbID,
			NavId:    req.NavID,
			ParentID: req.ParentID,
			Type:     domain.NodeTypeFolder,
			Name:     name,
			Emoji:    req.Emoji,
			MaxNode:  domain.GetBaseEditionLimitation(ctx).MaxNode,
			Position: req.Position,
		}
		nodeID, err := u.nodeUsecase.Create(ctx, createReq, authInfo.UserID)
		if err != nil {
			return nil, err
		}
		return &map[string]any{
			"node_id": nodeID,
			"type":    domain.NodeTypeFolder,
		}, nil
	})
}

func (u *MCPUsecase) ImportArticle(ctx context.Context, kbID string, req *domain.MCPImportArticleReq) (*domain.KenFutImportArticleResp, error) {
	if _, err := mcpWriteAuth(ctx); err != nil {
		return nil, err
	}
	if u.fileUsecase == nil {
		return nil, errors.New("file usecase is not configured")
	}
	resp, err := u.fileUsecase.ImportExternalArticle(ctx, domain.KenFutImportArticleReq{
		KBID:   kbID,
		URL:    req.URL,
		HTML:   req.HTML,
		Format: req.Format,
	})
	if err != nil {
		return nil, fmt.Errorf("%w: %v", domain.ErrMCPInvalidArgument, err)
	}
	return resp, nil
}

// GetSiteStyle 返回非敏感的站点展示风格设置，不暴露 allow_raw_html_scripts 等安全开关。
func (u *MCPUsecase) GetSiteStyle(ctx context.Context, kbID string) (*domain.MCPSiteStyleResp, error) {
	if u.appUsecase == nil {
		return nil, errors.New("app usecase is not configured")
	}
	app, err := u.appUsecase.GetAppDetailByKBIDAndAppType(ctx, kbID, domain.AppTypeWeb)
	if err != nil {
		return nil, err
	}
	style := app.Settings.ThemeAndStyle
	return &domain.MCPSiteStyleResp{
		DocWidth:           style.DocWidth,
		BlogListStyle:      style.BlogListStyle,
		BlogDetailStyle:    style.BlogDetailStyle,
		DocStyle:           style.DocStyle,
		ContentDistinction: style.ContentDistinction,
	}, nil
}

// UpdateSiteStyle 仅更新非敏感的站点视觉样式字段，保留 allow_raw_html_scripts 及其他安全配置不变。
func (u *MCPUsecase) UpdateSiteStyle(ctx context.Context, kbID string, req *domain.MCPUpdateSiteStyleReq) (*domain.MCPSiteStyleResp, error) {
	if u.appUsecase == nil {
		return nil, errors.New("app usecase is not configured")
	}
	if req.DocWidth == nil && req.BlogListStyle == nil && req.BlogDetailStyle == nil && req.DocStyle == nil && req.ContentDistinction == nil {
		return nil, fmt.Errorf("%w: provide at least one site style field to update", domain.ErrMCPInvalidArgument)
	}
	return u.appUsecase.UpdateWebThemeAndStyle(ctx, kbID, req)
}

func (u *MCPUsecase) ListTrash(ctx context.Context, kbID string) ([]domain.NodeRecycleBinItem, error) {
	items, err := u.nodeUsecase.RecycleBinList(ctx, kbID)
	if err != nil {
		return nil, err
	}
	if items == nil {
		items = []domain.NodeRecycleBinItem{}
	}
	return items, nil
}

func (u *MCPUsecase) RestoreFromTrash(ctx context.Context, kbID string, req *domain.MCPRestoreTrashReq) (map[string]any, error) {
	if _, err := mcpWriteAuth(ctx); err != nil {
		return nil, err
	}
	ids := make([]string, 0, len(req.NodeIDs))
	for _, id := range req.NodeIDs {
		if trimmed := strings.TrimSpace(id); trimmed != "" {
			ids = append(ids, trimmed)
		}
	}
	if len(ids) == 0 {
		return nil, fmt.Errorf("%w: node_ids is required", domain.ErrMCPInvalidArgument)
	}
	if err := u.nodeUsecase.NodeAction(ctx, &domain.NodeActionReq{
		KBID:   kbID,
		IDs:    ids,
		Action: "restore",
	}); err != nil {
		return nil, err
	}
	return map[string]any{
		"restored_ids": ids,
	}, nil
}
