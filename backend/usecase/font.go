package usecase

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io/fs"
	"net/http"
	"path"
	"strings"
	"sync"
	"time"

	"github.com/minio/minio-go/v7"

	"github.com/chaitin/panda-wiki/assets"
	"github.com/chaitin/panda-wiki/domain"
	"github.com/chaitin/panda-wiki/log"
	"github.com/chaitin/panda-wiki/store/s3"
)

const (
	// 字体资源在对象存储中的路径前缀，同时是内嵌资源目录
	fontObjectPrefix = "fonts/harmonyos-sc"
	// FontCSSPath 站点字体样式表对外路径（API 动态生成）
	FontCSSPath = "/share/v1/fonts/all.css"

	fontSyncRetryInterval = 30 * time.Second
	fontSyncTimeout       = 5 * time.Minute
)

// fontFileSpecs 内嵌字体清单：官方未修改的 HarmonyOS Sans SC 源文件与许可协议
// 站点实际使用的字重：Regular 400 / Medium 500 / Bold 700
var fontFileSpecs = []struct {
	name        string
	weight      int
	contentType string
}{
	{name: "HarmonyOS_Sans_SC_Regular.ttf", weight: 400, contentType: "font/ttf"},
	{name: "HarmonyOS_Sans_SC_Medium.ttf", weight: 500, contentType: "font/ttf"},
	{name: "HarmonyOS_Sans_SC_Bold.ttf", weight: 700, contentType: "font/ttf"},
	{name: "LICENSE.txt", weight: 0, contentType: "text/plain; charset=utf-8"},
}

type fontFile struct {
	name        string
	weight      int
	contentType string
	data        []byte
}

// FontUsecase 站点字体管理：字体随 API 镜像分发（go:embed），
// 对象存储可用时自动上传并从对象存储加载，否则回退为 API 直接输出内嵌字体。
type FontUsecase struct {
	logger   *log.Logger
	s3Client *s3.ClientHolder

	files  []fontFile
	byName map[string]fontFile

	mu         sync.Mutex
	syncedKey  string // 字体已成功同步到对象存储时的存储配置签名
	attemptKey string // 最近一次同步尝试对应的存储配置签名
	attemptAt  time.Time
	syncing    bool
}

func NewFontUsecase(logger *log.Logger, s3Client *s3.ClientHolder) (*FontUsecase, error) {
	u := &FontUsecase{
		logger:   logger.WithModule("usecase.font"),
		s3Client: s3Client,
		files:    make([]fontFile, 0, len(fontFileSpecs)),
		byName:   make(map[string]fontFile, len(fontFileSpecs)),
	}
	for _, spec := range fontFileSpecs {
		data, err := fs.ReadFile(assets.Fonts, path.Join(fontObjectPrefix, spec.name))
		if err != nil {
			return nil, fmt.Errorf("read embedded font asset %s: %w", spec.name, err)
		}
		f := fontFile{name: spec.name, weight: spec.weight, contentType: spec.contentType, data: data}
		u.files = append(u.files, f)
		u.byName[spec.name] = f
	}
	return u, nil
}

// EnsureSync 当前存储配置下字体尚未同步时，在后台把内嵌字体上传到对象存储。
// 非阻塞：上传完成前 CSS() 返回内嵌字体地址，完成后切到对象存储地址。
func (u *FontUsecase) EnsureSync() {
	setting := u.s3Client.SettingSnapshot()
	key := fontStorageKey(setting)
	if key == "" {
		return
	}

	u.mu.Lock()
	if u.syncedKey == key || u.syncing {
		u.mu.Unlock()
		return
	}
	if u.attemptKey == key && time.Since(u.attemptAt) < fontSyncRetryInterval {
		u.mu.Unlock()
		return
	}
	u.syncing = true
	u.attemptKey = key
	u.attemptAt = time.Now()
	u.mu.Unlock()

	endpoint, bucket := setting.Endpoint, setting.Bucket
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), fontSyncTimeout)
		defer cancel()
		err := u.syncToStorage(ctx)
		u.mu.Lock()
		u.syncing = false
		if err != nil {
			u.mu.Unlock()
			u.logger.Warn("sync font assets to storage failed, keep serving embedded fonts",
				log.String("endpoint", endpoint), log.String("bucket", bucket), log.Error(err))
			return
		}
		u.syncedKey = key
		u.mu.Unlock()
		u.logger.Info("font assets synced to storage",
			log.String("endpoint", endpoint), log.String("bucket", bucket))
	}()
}

// syncToStorage 把内嵌字体逐个上传到当前存储桶；已存在且大小一致的对象跳过
func (u *FontUsecase) syncToStorage(ctx context.Context) error {
	if err := u.s3Client.Ensure(ctx); err != nil {
		return fmt.Errorf("ensure storage client: %w", err)
	}
	for _, f := range u.files {
		objectName := fontObjectPrefix + "/" + f.name
		info, err := u.s3Client.StatObject(ctx, objectName)
		if err == nil && info.Size == int64(len(f.data)) {
			continue
		}
		if err != nil && !isObjectNotFound(err) {
			return fmt.Errorf("stat object %s: %w", objectName, err)
		}
		if _, err := u.s3Client.PutObject(ctx, objectName, bytes.NewReader(f.data), int64(len(f.data)),
			minio.PutObjectOptions{ContentType: f.contentType}); err != nil {
			return fmt.Errorf("put object %s: %w", objectName, err)
		}
	}
	return nil
}

// CSS 生成站点字体样式表：字体已同步到对象存储时指向存储地址，否则回退指向 API 内嵌字体。
func (u *FontUsecase) CSS() string {
	key := fontStorageKey(u.s3Client.SettingSnapshot())
	u.mu.Lock()
	synced := key != "" && u.syncedKey == key
	u.mu.Unlock()

	// 相对 CSS 文件所在路径（/share/v1/fonts/）解析，兼容子路径部署
	urlPrefix := "./" + path.Base(fontObjectPrefix)
	if synced {
		urlPrefix = u.storageBaseURL()
	}
	var b strings.Builder
	for _, f := range u.files {
		if f.weight == 0 {
			continue
		}
		fmt.Fprintf(&b,
			"@font-face{font-family:'HarmonyOS Sans SC';font-style:normal;font-weight:%d;font-display:swap;src:url('%s/%s') format('truetype');}\n",
			f.weight, urlPrefix, f.name)
	}
	return b.String()
}

// Asset 返回内嵌字体文件内容与类型（对象存储不可用时的回退路径）
func (u *FontUsecase) Asset(name string) ([]byte, string, bool) {
	f, ok := u.byName[name]
	if !ok {
		return nil, "", false
	}
	return f.data, f.contentType, true
}

// storageBaseURL 对象存储上字体文件的前缀：配置了 public_url 时为绝对地址，
// 否则为经反代同源访问的相对路径（/{bucket}/...）
func (u *FontUsecase) storageBaseURL() string {
	setting := u.s3Client.SettingSnapshot()
	if setting.PublicURL != "" {
		return strings.TrimRight(setting.PublicURL, "/") + "/" + fontObjectPrefix
	}
	return "/" + setting.Bucket + "/" + fontObjectPrefix
}

// fontStorageKey 标识当前存储配置；配置变化后需要重新上传字体
func fontStorageKey(s *domain.StorageSetting) string {
	if s == nil || s.Endpoint == "" || s.Bucket == "" || s.AccessKey == "" || s.SecretKey == "" {
		return ""
	}
	return fmt.Sprintf("%s|%s|%s|%s|%v|%s", s.Endpoint, s.Bucket, s.PublicURL, s.Region, s.Secure, s.AccessKey)
}

// isObjectNotFound 判定 stat 错误是否为对象不存在（S3 兼容实现返回 NoSuchKey/NotFound 或 404）
func isObjectNotFound(err error) bool {
	if err == nil {
		return false
	}
	if errors.Is(err, fs.ErrNotExist) {
		return true
	}
	resp := minio.ToErrorResponse(err)
	return resp.Code == "NoSuchKey" || resp.Code == "NotFound" || resp.StatusCode == http.StatusNotFound
}
