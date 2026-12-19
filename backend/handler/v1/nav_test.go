package v1

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-playground/validator"
	"github.com/labstack/echo/v4"

	navV1 "github.com/chaitin/panda-wiki/api/nav/v1"
	"github.com/chaitin/panda-wiki/config"
	"github.com/chaitin/panda-wiki/consts"
	"github.com/chaitin/panda-wiki/domain"
	"github.com/chaitin/panda-wiki/handler"
	"github.com/chaitin/panda-wiki/log"
	"github.com/chaitin/panda-wiki/usecase"
)

type testEchoValidator struct {
	v *validator.Validate
}

func (tv *testEchoValidator) Validate(i any) error {
	return tv.v.Struct(i)
}

func TestNavPermissionEditHTTPValidationAndEditionGate(t *testing.T) {
	cfg, err := config.NewConfig()
	if err != nil {
		t.Fatalf("new config: %v", err)
	}
	logger := log.NewLogger(cfg)
	e := echo.New()
	e.Validator = &testEchoValidator{v: validator.New()}

	h := &NavHandler{
		BaseHandler: handler.NewBaseHandler(e, logger, cfg, nil, nil, nil),
		logger:      logger.WithModule("handler.v1.nav.test"),
		usecase:     &usecase.NavUsecase{},
	}

	sendRaw := func(raw []byte, edition consts.LicenseEdition) domain.PWResponse {
		t.Helper()
		req := httptest.NewRequest(http.MethodPut, "/api/v1/nav/permission", bytes.NewReader(raw))
		req.Header.Set(echo.HeaderContentType, echo.MIMEApplicationJSON)
		rec := httptest.NewRecorder()
		c := e.NewContext(req, rec)
		c.Set("edition", edition)
		if err := h.NavPermissionEdit(c); err != nil {
			t.Fatalf("handler error: %v", err)
		}
		if rec.Code != http.StatusOK {
			t.Fatalf("expected status 200, got %d: %s", rec.Code, rec.Body.String())
		}
		var resp domain.PWResponse
		if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
			t.Fatalf("decode response: %v", err)
		}
		return resp
	}

	send := func(payload any, edition consts.LicenseEdition) domain.PWResponse {
		t.Helper()
		raw, err := json.Marshal(payload)
		if err != nil {
			t.Fatalf("marshal payload: %v", err)
		}
		return sendRaw(raw, edition)
	}

	if resp := send(navV1.NavPermissionEditReq{NavId: "nav-1"}, consts.LicenseEditionEnterprise); resp.Success {
		t.Fatal("expected failure when kb_id and permissions are missing")
	}

	if resp := send(navV1.NavPermissionEditReq{
		KbId:  "kb-1",
		NavId: "nav-1",
		Permissions: &domain.NodePermissions{
			Answerable: "bad",
			Visitable:  consts.NodeAccessPermOpen,
			Visible:    consts.NodeAccessPermOpen,
		},
	}, consts.LicenseEditionEnterprise); resp.Success {
		t.Fatal("expected failure for invalid permission enum")
	}

	resp := send(navV1.NavPermissionEditReq{
		KbId:  "kb-1",
		NavId: "nav-1",
		Permissions: &domain.NodePermissions{
			Answerable: consts.NodeAccessPermPartial,
			Visitable:  consts.NodeAccessPermOpen,
			Visible:    consts.NodeAccessPermOpen,
		},
	}, consts.LicenseEditionFree)
	if resp.Success || resp.Message != domain.ErrCodePermissionDenied.Message {
		t.Fatalf("expected permission denied response, got %#v", resp)
	}

	// JSON 字段名大小写变体导致鉴权目标与绑定目标不一致时应拒绝
	ambiguousRaw := []byte(`{"kb_id":"kb-allowed","KB_ID":"kb-other","nav_id":"nav-1","permissions":{"answerable":"open","visitable":"open","visible":"open"}}`)
	if resp := sendRaw(ambiguousRaw, consts.LicenseEditionEnterprise); resp.Success || resp.Message != domain.ErrCodePermissionDenied.Message {
		t.Fatalf("expected permission denied for ambiguous kb_id, got %#v", resp)
	}
	upperOnlyRaw := []byte(`{"KB_ID":"kb-other","nav_id":"nav-1","permissions":{"answerable":"open","visitable":"open","visible":"open"}}`)
	if resp := sendRaw(upperOnlyRaw, consts.LicenseEditionEnterprise); resp.Success || resp.Message != domain.ErrCodePermissionDenied.Message {
		t.Fatalf("expected permission denied for non-canonical KB_ID, got %#v", resp)
	}
}
