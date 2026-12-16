package usecase

import (
	"crypto/sha256"
	"encoding/hex"
	"log/slog"
	"strings"
	"testing"

	"github.com/chaitin/panda-wiki/config"
	"github.com/chaitin/panda-wiki/log"
	"github.com/chaitin/panda-wiki/store/s3"
)

func newTestFontUsecase(t *testing.T, cfg *config.Config) *FontUsecase {
	t.Helper()
	if cfg == nil {
		cfg = &config.Config{}
	}
	logger := &log.Logger{Logger: slog.Default()}
	holder := s3.NewClientHolder(cfg, nil, logger)
	u, err := NewFontUsecase(logger, holder)
	if err != nil {
		t.Fatalf("NewFontUsecase: %v", err)
	}
	return u
}

func TestFontUsecaseCSSFallsBackToEmbeddedAssets(t *testing.T) {
	u := newTestFontUsecase(t, nil)
	css := u.CSS()
	for _, want := range []string{
		"font-family:'HarmonyOS Sans SC'",
		"font-weight:400",
		"font-weight:500",
		"font-weight:700",
		"src:url('./harmonyos-sc/HarmonyOS_Sans_SC_Regular.ttf') format('truetype')",
		"src:url('./harmonyos-sc/HarmonyOS_Sans_SC_Medium.ttf') format('truetype')",
		"src:url('./harmonyos-sc/HarmonyOS_Sans_SC_Bold.ttf') format('truetype')",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("CSS missing %q:\n%s", want, css)
		}
	}
	if strings.Contains(css, "http") {
		t.Errorf("回退 CSS 应指向内嵌相对路径，实际：\n%s", css)
	}
}

func TestFontUsecaseCSSUsesStoragePublicURLAfterSync(t *testing.T) {
	cfg := &config.Config{}
	cfg.S3.Endpoint = "s3.example.com"
	cfg.S3.AccessKey = "ak"
	cfg.S3.SecretKey = "sk"
	cfg.S3.Bucket = "bucket-demo"
	cfg.S3.PublicURL = "https://cdn.example.com"
	u := newTestFontUsecase(t, cfg)
	key := fontStorageKey(u.s3Client.SettingSnapshot())
	if key == "" {
		t.Fatal("配置完整时 storage key 不应为空")
	}
	u.mu.Lock()
	u.syncedKey = key
	u.mu.Unlock()
	css := u.CSS()
	if !strings.Contains(css, "src:url('https://cdn.example.com/fonts/harmonyos-sc/HarmonyOS_Sans_SC_Regular.ttf')") {
		t.Errorf("同步后 CSS 应指向存储公网地址：\n%s", css)
	}
}

func TestFontUsecaseCSSUsesSameOriginBucketPathWithoutPublicURL(t *testing.T) {
	cfg := &config.Config{}
	cfg.S3.Endpoint = "minio:9000"
	cfg.S3.AccessKey = "ak"
	cfg.S3.SecretKey = "sk"
	cfg.S3.Bucket = "static-file"
	u := newTestFontUsecase(t, cfg)
	key := fontStorageKey(u.s3Client.SettingSnapshot())
	u.mu.Lock()
	u.syncedKey = key
	u.mu.Unlock()
	css := u.CSS()
	if !strings.Contains(css, "src:url('/static-file/fonts/harmonyos-sc/HarmonyOS_Sans_SC_Regular.ttf')") {
		t.Errorf("未配置 public_url 时 CSS 应指向同源桶反代路径：\n%s", css)
	}
}

func TestFontUsecaseAssetsAreUnmodifiedOfficialFiles(t *testing.T) {
	u := newTestFontUsecase(t, nil)
	cases := []struct {
		name        string
		sha256      string
		contentType string
	}{
		{"HarmonyOS_Sans_SC_Regular.ttf", "297b088424be212207df2ce8b98e335468b782aa6b96832af0b8b773d711e2b1", "font/ttf"},
		{"HarmonyOS_Sans_SC_Medium.ttf", "6ed1553edccddc48eb27ff25d134a4a715cf54211238d4840b3038576cba1944", "font/ttf"},
		{"HarmonyOS_Sans_SC_Bold.ttf", "43a424b85e47fb53a17b3b32026a71801f86f8e022ca6798d186b47d39fa5f01", "font/ttf"},
	}
	for _, tc := range cases {
		data, contentType, ok := u.Asset(tc.name)
		if !ok {
			t.Fatalf("内嵌字体 %s 缺失", tc.name)
		}
		if contentType != tc.contentType {
			t.Errorf("%s Content-Type = %q, 期望 %q", tc.name, contentType, tc.contentType)
		}
		sum := sha256.Sum256(data)
		if got := hex.EncodeToString(sum[:]); got != tc.sha256 {
			t.Errorf("%s sha256 = %s, 期望官方文件 %s", tc.name, got, tc.sha256)
		}
	}
	if _, _, ok := u.Asset("LICENSE.txt"); !ok {
		t.Error("内嵌 LICENSE.txt 缺失")
	}
	if _, _, ok := u.Asset("../assets.go"); ok {
		t.Error("未知文件名不应被 Asset 接受")
	}
}
