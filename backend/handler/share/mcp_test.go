package share

import (
	"net/http"
	"strings"
	"testing"

	"github.com/mark3labs/mcp-go/mcp"

	"github.com/chaitin/panda-wiki/consts"
	"github.com/chaitin/panda-wiki/domain"
)

func TestMCPBearerToken(t *testing.T) {
	request := &http.Request{Header: http.Header{}}
	request.Header.Set("Authorization", "Bearer kfw_test")
	if got := mcpBearerToken(request); got != "kfw_test" {
		t.Fatalf("bearer token = %q, want kfw_test", got)
	}
	request = &http.Request{Header: http.Header{}}
	request.Header.Set("X-API-Key", "kfw_header")
	if got := mcpBearerToken(request); got != "kfw_header" {
		t.Fatalf("X-API-Key token = %q, want kfw_header", got)
	}
	request = &http.Request{Header: http.Header{}}
	request.Header.Set("Authorization", "Basic abc")
	if got := mcpBearerToken(request); got != "" {
		t.Fatalf("unsupported auth header returned %q", got)
	}
}

func TestMCPToolScopes(t *testing.T) {
	cases := map[string]domain.MCPScope{
		"get_doc":                 domain.MCPScopeRead,
		"update_doc":              domain.MCPScopeWrite,
		"publish_docs":            domain.MCPScopePublish,
		"moderate_comment":        domain.MCPScopeOps,
		"get_stats":               domain.MCPScopeOps,
		"audit_contribution":      domain.MCPScopeOps,
		"get_content_metadata":    domain.MCPScopeRead,
		"update_content_metadata": domain.MCPScopeWrite,
		"list_articles":           domain.MCPScopeRead,
		"create_folder":           domain.MCPScopeWrite,
		"import_article":          domain.MCPScopeWrite,
		"get_site_style":          domain.MCPScopeRead,
		"update_site_style":       domain.MCPScopeOps,
		"list_trash":              domain.MCPScopeWrite,
		"restore_from_trash":      domain.MCPScopeWrite,
	}
	for tool, expected := range cases {
		if actual, ok := mcpToolScopes[tool]; !ok || actual != expected {
			t.Fatalf("tool %q scope = %q (exists=%v), want %q", tool, actual, ok, expected)
		}
	}
}

func TestMCPResultText(t *testing.T) {
	result := mcp.NewToolResultText("hello")
	if got := mcpResultText(result); got != "hello" {
		t.Fatalf("mcpResultText = %q, want hello", got)
	}
	if got := mcpResultText(nil); got != "" {
		t.Fatalf("nil result text = %q, want empty", got)
	}
}

func TestMCPToolAllowedUpdateSiteStyleRequiresFullControl(t *testing.T) {
	dataOp := &domain.MCPAuthInfo{
		Permission: consts.UserKBPermissionDataOperate,
		Scopes:     domain.ScopesForKBPermission(consts.UserKBPermissionDataOperate),
	}
	if _, known, allowed := mcpToolAllowed("update_site_style", dataOp); !known || allowed {
		t.Fatalf("data_operate must not be allowed to call update_site_style (known=%v, allowed=%v)", known, allowed)
	}
	if _, known, allowed := mcpToolAllowed("list_trash", dataOp); !known || allowed {
		t.Fatalf("data_operate without write scope must not access list_trash")
	}

	fullCtrl := &domain.MCPAuthInfo{
		Permission: consts.UserKBPermissionFullControl,
		Scopes:     domain.ScopesForKBPermission(consts.UserKBPermissionFullControl),
	}
	if _, known, allowed := mcpToolAllowed("update_site_style", fullCtrl); !known || !allowed {
		t.Fatalf("full_control must be allowed to call update_site_style")
	}
	if _, known, allowed := mcpToolAllowed("list_trash", fullCtrl); !known || !allowed {
		t.Fatalf("full_control must be allowed to call list_trash")
	}

	anonRead := &domain.MCPAuthInfo{
		Scopes: map[domain.MCPScope]bool{domain.MCPScopeRead: true},
	}
	if _, known, allowed := mcpToolAllowed("list_trash", anonRead); !known || allowed {
		t.Fatalf("read-only caller must not be allowed to call list_trash")
	}
}

func TestParseMCPCTAsJSON(t *testing.T) {
	if _, err := parseMCPCTAsJSON("null"); err == nil {
		t.Fatal("expected null ctas_json to be rejected")
	}
	if _, err := parseMCPCTAsJSON(`{"label":"x"}`); err == nil {
		t.Fatal("expected object ctas_json to be rejected")
	}
	empty, err := parseMCPCTAsJSON("[]")
	if err != nil || len(empty) != 0 {
		t.Fatalf("expected empty array to succeed, got len=%d err=%v", len(empty), err)
	}
	items, err := parseMCPCTAsJSON(`[{"label":"立即试用","url":"https://example.test"}]`)
	if err != nil || len(items) != 1 || items[0].Label != "立即试用" {
		t.Fatalf("expected valid array to parse, got %+v err=%v", items, err)
	}
}

func TestSanitizeMCPAuditPayloadRedactsImportArticle(t *testing.T) {
	req := mcp.CallToolRequest{}
	req.Params.Name = "import_article"
	req.Params.Arguments = map[string]any{
		"url":    "https://example.test/private?token=TEST_TOKEN",
		"html":   "<html><body>secret body</body></html>",
		"format": "raw_html",
	}
	res, err := mcp.NewToolResultJSON(&domain.KenFutImportArticleResp{
		Title:          "secret title",
		Content:        "<html><body>secret body</body></html>",
		ImportedImages: 2,
		FailedImages:   []string{"https://example.test/img?sig=TEST_TOKEN"},
	})
	if err != nil {
		t.Fatalf("NewToolResultJSON failed: %v", err)
	}

	reqJSON, respJSON, auditErr := sanitizeMCPAuditPayload("import_article", req, res, "", nil)
	if auditErr != "" {
		t.Fatalf("expected empty auditErr on success, got %q", auditErr)
	}
	if strings.Contains(string(reqJSON), "TEST_TOKEN") || strings.Contains(string(reqJSON), "secret body") {
		t.Fatalf("request audit payload leaked sensitive data: %s", string(reqJSON))
	}
	if strings.Contains(string(respJSON), "TEST_TOKEN") || strings.Contains(string(respJSON), "secret body") {
		t.Fatalf("response audit payload leaked sensitive data: %s", string(respJSON))
	}
	if !strings.Contains(string(respJSON), `"imported_images":2`) || !strings.Contains(string(respJSON), `"failed_images_count":1`) {
		t.Fatalf("expected safe counts in response audit summary, got: %s", string(respJSON))
	}

	req.Params.Arguments = map[string]any{
		"url":    "https://example.test/private?token=TEST_TOKEN",
		"format": "https://example.test/leak?token=TEST_TOKEN",
	}
	errRes := mcp.NewToolResultError(`failed to fetch article: Get "https://example.test/private?token=TEST_TOKEN": dial tcp timeout`)
	errReqJSON, _, sanitizedErr := sanitizeMCPAuditPayload("import_article", req, errRes, mcpResultText(errRes), nil)
	if strings.Contains(string(errReqJSON), "TEST_TOKEN") || !strings.Contains(string(errReqJSON), `"format":"invalid"`) {
		t.Fatalf("invalid format was not allowlisted in request audit summary: %s", string(errReqJSON))
	}
	if strings.Contains(sanitizedErr, "TEST_TOKEN") || sanitizedErr != "import_article_failed" {
		t.Fatalf("error message leaked URL or was not normalized: %q", sanitizedErr)
	}
}
