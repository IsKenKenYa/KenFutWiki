package share

import (
	"net/http"

	"github.com/labstack/echo/v4"

	"github.com/chaitin/panda-wiki/handler"
	"github.com/chaitin/panda-wiki/log"
	"github.com/chaitin/panda-wiki/usecase"
)

// ShareFontHandler 对外提供站点字体样式表与内嵌回退字体文件（无需登录与知识库上下文）
type ShareFontHandler struct {
	*handler.BaseHandler
	logger      *log.Logger
	fontUsecase *usecase.FontUsecase
}

func NewShareFontHandler(
	e *echo.Echo,
	baseHandler *handler.BaseHandler,
	logger *log.Logger,
	fontUsecase *usecase.FontUsecase,
) *ShareFontHandler {
	h := &ShareFontHandler{
		BaseHandler: baseHandler,
		logger:      logger.WithModule("handler.share.font"),
		fontUsecase: fontUsecase,
	}
	group := e.Group("share/v1/fonts", func(next echo.HandlerFunc) echo.HandlerFunc {
		return func(c echo.Context) error {
			c.Response().Header().Set("Access-Control-Allow-Origin", "*")
			c.Response().Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
			c.Response().Header().Set("Access-Control-Allow-Headers", "Content-Type, Origin, Accept")
			if c.Request().Method == http.MethodOptions {
				return c.NoContent(http.StatusOK)
			}
			return next(c)
		}
	})
	group.GET("/all.css", h.GetCSS)
	group.GET("/harmonyos-sc/:name", h.GetAsset)
	return h
}

// GetCSS 站点字体样式表：字体同步到对象存储后指向存储地址，否则回退指向 API 内嵌字体
func (h *ShareFontHandler) GetCSS(c echo.Context) error {
	h.fontUsecase.EnsureSync()
	c.Response().Header().Set("Cache-Control", "no-cache")
	return c.Blob(http.StatusOK, "text/css; charset=utf-8", []byte(h.fontUsecase.CSS()))
}

// GetAsset 输出内嵌的官方未修改字体文件（无对象存储时的回退路径）
func (h *ShareFontHandler) GetAsset(c echo.Context) error {
	data, contentType, ok := h.fontUsecase.Asset(c.Param("name"))
	if !ok {
		return echo.ErrNotFound
	}
	c.Response().Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	return c.Blob(http.StatusOK, contentType, data)
}
