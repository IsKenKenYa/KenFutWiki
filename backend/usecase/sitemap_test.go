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
			Title:        "快速部署",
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
	if !strings.Contains(body, "- [快速部署](https://docs.example.test/node/d1)") {
		t.Fatalf("missing doc entry:\n%s", body)
	}
}
