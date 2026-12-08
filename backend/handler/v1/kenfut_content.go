package v1

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/labstack/echo/v4"
	echoMiddleware "github.com/labstack/echo/v4/middleware"
	"gorm.io/gorm"

	"github.com/chaitin/panda-wiki/consts"
	"github.com/chaitin/panda-wiki/domain"
	"github.com/chaitin/panda-wiki/middleware"
	"github.com/chaitin/panda-wiki/usecase"
)

type KenFutContentHandler struct {
	usecase     *usecase.KenFutContentUsecase
	fileUsecase *usecase.FileUsecase
}

func NewKenFutContentHandler(e *echo.Echo, u *usecase.KenFutContentUsecase, fileUsecase *usecase.FileUsecase, auth middleware.AuthMiddleware) *KenFutContentHandler {
	h := &KenFutContentHandler{usecase: u, fileUsecase: fileUsecase}
	e.POST(
		"/api/kenfut/v1/contents/import-article",
		h.ImportArticle,
		echoMiddleware.BodyLimit("6M"),
		auth.Authorize,
		auth.ValidateKBUserPerm(consts.UserKBPermissionDocManage),
	)
	group := e.Group("/api/kenfut/v1/contents", auth.Authorize, auth.ValidateKBUserPerm(consts.UserKBPermissionDocManage))
	group.GET("", h.List)
	group.GET("/:node_id", h.Get)
	group.PUT("/:node_id", h.Update)
	return h
}

func contentAdminError(c echo.Context, err error, status int) error {
	if errors.Is(err, gorm.ErrRecordNotFound) {
		status = http.StatusNotFound
	}
	if status >= http.StatusInternalServerError {
		c.Logger().Error(err)
		return c.JSON(status, domain.PWResponse{Success: false, Message: "content operation failed"})
	}
	return c.JSON(status, domain.PWResponse{Success: false, Message: err.Error()})
}

// List lists editable documents and articles with draft metadata for admin management.
//
//	@Summary	List content drafts for admin
//	@Tags		kenfut_content
//	@Security	bearerAuth
//	@Param		kb_id		query		string	true	"Knowledge base"
//	@Param		channel		query		string	false	"Channel filter: article, only_article, both, docs, all"
//	@Param		q			query		string	false	"Search query"
//	@Param		category	query		string	false	"Category filter"
//	@Param		featured	query		bool	false	"Featured filter"
//	@Param		page		query		int		false	"Page number"
//	@Param		page_size	query		int		false	"Page size"
//	@Success	200			{object}	domain.PWResponse{data=domain.KenFutAdminContentListResp}
//	@Router		/api/kenfut/v1/contents [get]
func (h *KenFutContentHandler) List(c echo.Context) error {
	kbID := c.QueryParam("kb_id")
	if kbID == "" {
		return c.JSON(http.StatusBadRequest, domain.PWResponse{Message: "kb_id is required"})
	}
	page, _ := strconv.Atoi(c.QueryParam("page"))
	pageSize, _ := strconv.Atoi(c.QueryParam("page_size"))
	resp, err := h.usecase.ListAdminDrafts(c.Request().Context(), domain.KenFutAdminContentListReq{
		KBID:     kbID,
		Channel:  c.QueryParam("channel"),
		Query:    c.QueryParam("q"),
		Category: c.QueryParam("category"),
		Featured: c.QueryParam("featured") == "true",
		Page:     page,
		PageSize: pageSize,
	})
	if err != nil {
		if errors.Is(err, usecase.ErrInvalidAdminContentQuery) {
			return contentAdminError(c, err, http.StatusBadRequest)
		}
		return contentAdminError(c, err, http.StatusInternalServerError)
	}
	return c.JSON(http.StatusOK, domain.PWResponse{Success: true, Data: resp})
}

// Get reads editable content metadata.
//
//	@Summary	Get content metadata draft
//	@Tags		kenfut_content
//	@Security	bearerAuth
//	@Param		kb_id	query		string	true	"Knowledge base"
//	@Param		node_id	path		string	true	"Node ID"
//	@Success	200		{object}	domain.PWResponse{data=domain.KenFutContentMetadata}
//	@Router		/api/kenfut/v1/contents/{node_id} [get]
func (h *KenFutContentHandler) Get(c echo.Context) error {
	kbID := c.QueryParam("kb_id")
	if kbID == "" {
		return c.JSON(http.StatusBadRequest, domain.PWResponse{Message: "kb_id is required"})
	}
	metadata, err := h.usecase.GetDraft(c.Request().Context(), kbID, c.Param("node_id"))
	if err != nil {
		return contentAdminError(c, err, http.StatusInternalServerError)
	}
	return c.JSON(http.StatusOK, domain.PWResponse{Success: true, Data: metadata})
}

// Update saves a draft and marks a published node as changed.
//
//	@Summary	Update content metadata draft
//	@Tags		kenfut_content
//	@Security	bearerAuth
//	@Param		node_id	path		string							true	"Node ID"
//	@Param		body	body		domain.KenFutContentMetadata	true	"Metadata; kb_id is required as query parameter"
//	@Param		kb_id	query		string							true	"Knowledge base"
//	@Success	200		{object}	domain.PWResponse{data=domain.KenFutContentMetadata}
//	@Router		/api/kenfut/v1/contents/{node_id} [put]
func (h *KenFutContentHandler) Update(c echo.Context) error {
	var req struct {
		domain.KenFutContentMetadata
		KBID string `json:"kb_id"`
	}
	if err := c.Bind(&req); err != nil {
		return contentAdminError(c, err, http.StatusBadRequest)
	}
	kbID := c.QueryParam("kb_id")
	if kbID == "" {
		kbID = req.KBID
	}
	if kbID == "" {
		return c.JSON(http.StatusBadRequest, domain.PWResponse{Message: "kb_id is required"})
	}
	// The query and body may not disagree with the scope checked by middleware.
	if req.KBID != "" && req.KBID != kbID {
		return c.JSON(http.StatusBadRequest, domain.PWResponse{Message: "conflicting knowledge base"})
	}
	req.NodeID = c.Param("node_id")
	if err := h.usecase.SaveDraft(c.Request().Context(), kbID, req.KenFutContentMetadata); err != nil {
		return contentAdminError(c, err, http.StatusBadRequest)
	}
	metadata, err := h.usecase.GetDraft(c.Request().Context(), kbID, req.NodeID)
	if err != nil {
		return contentAdminError(c, err, http.StatusInternalServerError)
	}
	return c.JSON(http.StatusOK, domain.PWResponse{Success: true, Data: metadata})
}

// ImportArticle imports an external or WeChat article, rehosts hotlink-protected images, and cleans inline styles.
//
//	@Summary	Import external or WeChat article
//	@Tags		kenfut_content
//	@Security	bearerAuth
//	@Param		body	body		domain.KenFutImportArticleReq	true	"Import request (kb_id required in body)"
//	@Success	200		{object}	domain.PWResponse{data=domain.KenFutImportArticleResp}
//	@Router		/api/kenfut/v1/contents/import-article [post]
func (h *KenFutContentHandler) ImportArticle(c echo.Context) error {
	var req domain.KenFutImportArticleReq
	if err := c.Bind(&req); err != nil {
		return contentAdminError(c, err, http.StatusBadRequest)
	}
	if req.KBID == "" {
		return c.JSON(http.StatusBadRequest, domain.PWResponse{Message: "kb_id is required"})
	}
	if queryKB := c.QueryParam("kb_id"); queryKB != "" && queryKB != req.KBID {
		return c.JSON(http.StatusBadRequest, domain.PWResponse{Message: "conflicting knowledge base"})
	}
	result, err := h.fileUsecase.ImportExternalArticle(c.Request().Context(), req)
	if err != nil {
		return contentAdminError(c, err, http.StatusBadRequest)
	}
	return c.JSON(http.StatusOK, domain.PWResponse{Success: true, Data: result})
}
