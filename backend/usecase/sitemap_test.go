package usecase

import (
	"strings"
	"testing"

	"github.com/chaitin/panda-wiki/domain"
)

func TestBuildRobotsTxt(t *testing.T) {
	body := BuildRobotsTxt("https://docs.example.test/")
	if !strings.Contains(body, "User-agent: *") || !strings.Contains(body, "Disallow: /editor/") {
		t.Fatalf("unexpected robots.txt body:\n%s", body)
	}
	if !strings.Contains(body, "Sitemap: https://docs.example.test/sitemap.xml") {
		t.Fatalf("expected sitemap line without trailing double slash:\n%s", body)
	}
}

func TestBuildLLMsTxt(t *testing.T) {
	body := BuildLLMsTxt("KenFutWiki", "开源文档与博客系统", "https://docs.example.test", []domain.KenFutContentItem{
		{
			ID:           "a1",
			Title:        "发布公告",
			Summary:      "v0.0.2 正式发布",
			CanonicalURL: "https://docs.example.test/blog/release-v002",
			KenFutContentMetadata: domain.KenFutContentMetadata{
				Channel: "article",
			},
		},
		{
			ID:           "d1",
			Title:        "快速部署 [v2]",
			CanonicalURL: "https://docs.example.test/node/d1",
			KenFutContentMetadata: domain.KenFutContentMetadata{
				Channel: "docs",
			},
		},
	})
	if !strings.Contains(body, "# KenFutWiki") || !strings.Contains(body, "## Articles") || !strings.Contains(body, "## Documentation") {
		t.Fatalf("missing expected llms.txt sections:\n%s", body)
	}
	if !strings.Contains(body, "- [发布公告](https://docs.example.test/blog/release-v002): v0.0.2 正式发布") {
		t.Fatalf("missing article entry:\n%s", body)
	}
	if !strings.Contains(body, `- [快速部署 \[v2\]](https://docs.example.test/node/d1)`) {
		t.Fatalf("missing escaped doc entry:\n%s", body)
	}
}

func TestAllowAnonymousPublicIndex(t *testing.T) {
	open := domain.AccessSettings{}
	if !open.AllowAnonymousPublicIndex() {
		t.Fatal("open site should allow public index")
	}
	forbidden := domain.AccessSettings{IsForbidden: true}
	if forbidden.AllowAnonymousPublicIndex() {
		t.Fatal("forbidden site must not allow public index")
	}
	simple := domain.AccessSettings{SimpleAuth: domain.SimpleAuth{Enabled: true, Password: "secret"}}
	if simple.AllowAnonymousPublicIndex() {
		t.Fatal("password-protected site must not allow public index")
	}
	enterprise := domain.AccessSettings{EnterpriseAuth: domain.EnterpriseAuth{Enabled: true}}
	if enterprise.AllowAnonymousPublicIndex() {
		t.Fatal("enterprise-protected site must not allow public index")
	}
}
