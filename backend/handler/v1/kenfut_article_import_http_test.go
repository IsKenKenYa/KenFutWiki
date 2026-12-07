package v1

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/labstack/echo/v4"

	"github.com/chaitin/panda-wiki/domain"
	"github.com/chaitin/panda-wiki/usecase"
)

func TestKenFutImportArticleHTTPFlow(t *testing.T) {
	e := echo.New()
	h := &KenFutContentHandler{
		fileUsecase: &usecase.FileUsecase{},
	}
	e.POST("/api/kenfut/v1/contents/import-article", h.ImportArticle)

	post := func(path string, payload any) *httptest.ResponseRecorder {
		t.Helper()
		raw, err := json.Marshal(payload)
		if err != nil {
			t.Fatalf("marshal payload: %v", err)
		}
		req := httptest.NewRequest(http.MethodPost, path, bytes.NewReader(raw))
		req.Header.Set(echo.HeaderContentType, echo.MIMEApplicationJSON)
		rec := httptest.NewRecorder()
		e.ServeHTTP(rec, req)
		return rec
	}

	if rec := post("/api/kenfut/v1/contents/import-article?kb_id=kb-a", domain.KenFutImportArticleReq{HTML: "<p>hi</p>"}); rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when body kb_id is missing, got %d: %s", rec.Code, rec.Body.String())
	}

	if rec := post("/api/kenfut/v1/contents/import-article?kb_id=kb-a", domain.KenFutImportArticleReq{KBID: "kb-b", HTML: "<p>hi</p>"}); rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when kb_id conflicts, got %d: %s", rec.Code, rec.Body.String())
	}

	if rec := post("/api/kenfut/v1/contents/import-article", domain.KenFutImportArticleReq{KBID: "kb-a"}); rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when url and html are empty, got %d: %s", rec.Code, rec.Body.String())
	}

	wechatHTML := `<html><body><h1 id="activity-name">产品发布说明</h1><div id="js_content"><p style="color:red;">核心更新内容</p><div id="js_pc_qr_code">二维码</div><script>evil()</script></div></body></html>`
	rec := post("/api/kenfut/v1/contents/import-article", domain.KenFutImportArticleReq{
		KBID:   "kb-a",
		HTML:   wechatHTML,
		Format: "markdown",
	})
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for html paste import, got %d: %s", rec.Code, rec.Body.String())
	}

	var resp struct {
		Success bool                           `json:"success"`
		Data    domain.KenFutImportArticleResp `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if !resp.Success {
		t.Fatalf("expected success=true, body=%s", rec.Body.String())
	}
	if resp.Data.Title != "产品发布说明" || resp.Data.ContentType != "md" {
		t.Fatalf("unexpected metadata: %+v", resp.Data)
	}
	if !strings.Contains(resp.Data.Content, "核心更新内容") || strings.Contains(resp.Data.Content, "二维码") || strings.Contains(resp.Data.Content, "evil") {
		t.Fatalf("unexpected cleaned content: %q", resp.Data.Content)
	}
}
