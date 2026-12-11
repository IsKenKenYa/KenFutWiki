package utils

import (
	"strings"
	"testing"
)

func TestSanitizeRawHTMLNoScripts(t *testing.T) {
	input := `<!DOCTYPE html>
<html>
<head>
  <title>Landing</title>
  <style>.hero { color: #111; display: grid; }</style>
  <meta http-equiv="refresh" content="0;url=https://evil.example">
  <script>alert('xss')</script>
</head>
<body>
  <section class="hero" onclick="evil()">
    <h1>产品发布</h1>
    <a href="javascript:alert(1)">bad</a>
    <a href="https://example.test/docs">good</a>
    <img src="https://example.test/a.png" onerror="evil()" alt="cover">
  </section>
</body>
</html>`

	out := SanitizeRawHTMLNoScripts(input)
	if strings.Contains(strings.ToLower(out), "<script") {
		t.Fatalf("expected script tag removed, got: %s", out)
	}
	if strings.Contains(strings.ToLower(out), "onclick") || strings.Contains(strings.ToLower(out), "onerror") {
		t.Fatalf("expected inline event handlers removed, got: %s", out)
	}
	if strings.Contains(strings.ToLower(out), "javascript:") {
		t.Fatalf("expected javascript url removed, got: %s", out)
	}
	if strings.Contains(strings.ToLower(out), "http-equiv=\"refresh\"") {
		t.Fatalf("expected meta refresh removed, got: %s", out)
	}
	if !strings.Contains(out, ".hero { color: #111; display: grid; }") {
		t.Fatalf("expected style block preserved, got: %s", out)
	}
	if !strings.Contains(out, "https://example.test/docs") || !strings.Contains(out, "产品发布") {
		t.Fatalf("expected valid content preserved, got: %s", out)
	}
}

func TestSanitizeRawHTMLNoScriptsFragment(t *testing.T) {
	input := `<style>.card{padding:16px}</style><div class="card" onmouseover="x()">hello<script>1</script></div>`
	out := SanitizeRawHTMLNoScripts(input)
	if strings.Contains(out, "<html>") {
		t.Fatalf("expected fragment without html wrapper, got: %s", out)
	}
	if strings.Contains(out, "<script") || strings.Contains(out, "onmouseover") {
		t.Fatalf("expected script and event removed, got: %s", out)
	}
	if !strings.Contains(out, "<style>.card{padding:16px}</style>") || !strings.Contains(out, "hello") {
		t.Fatalf("expected fragment style and text preserved, got: %s", out)
	}
}

func TestExtractPlainTextFromHTML(t *testing.T) {
	input := `<html><head><title>专题页</title><style>.a { color: red; }</style><script>const secret = 1;</script></head><body><h1>安装<strong>指南</strong></h1><p>支持<span>自定义</span>排版</p><svg><text>ignored</text></svg></body></html>`
	got := ExtractPlainTextFromHTML(input)
	if strings.Contains(got, "color: red") || strings.Contains(got, "secret") || strings.Contains(got, "ignored") {
		t.Fatalf("expected non-content tags skipped, got: %q", got)
	}
	if !strings.Contains(got, "安装指南") || !strings.Contains(got, "支持自定义排版") {
		t.Fatalf("expected inline tags not to break continuous words, got: %q", got)
	}
}

func TestSanitizeRawHTMLNestedIframeSrcdoc(t *testing.T) {
	input := `<div><iframe srcdoc="<p>ok</p><script>alert(1)</script>"></iframe></div>`
	out := SanitizeRawHTMLNoScripts(input)
	if strings.Contains(strings.ToLower(out), "alert(1)") || strings.Contains(strings.ToLower(out), "&lt;script") {
		t.Fatalf("expected nested iframe srcdoc script removed, got: %s", out)
	}
}
