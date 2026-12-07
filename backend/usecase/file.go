package usecase

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"mime/multipart"
	"net"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/minio/minio-go/v7"
	"gorm.io/gorm"

	"github.com/chaitin/panda-wiki/config"
	"github.com/chaitin/panda-wiki/consts"
	"github.com/chaitin/panda-wiki/domain"
	"github.com/chaitin/panda-wiki/log"
	"github.com/chaitin/panda-wiki/repo/pg"
	"github.com/chaitin/panda-wiki/store/s3"
	"github.com/chaitin/panda-wiki/utils"
)

type FileUsecase struct {
	logger            *log.Logger
	s3Client          *s3.ClientHolder
	config            *config.Config
	systemSettingRepo *pg.SystemSettingRepo
	httpClient        *http.Client
}

const approvedIPDialTimeout = 10 * time.Second

const approvedIPDialAttemptTimeout = 3 * time.Second

const remoteDownloadTimeout = 2 * time.Minute

// MaxUploadImageSize 与前台评论、问答图片的大小限制保持一致
const MaxUploadImageSize int64 = 10 * 1024 * 1024

func NewFileUsecase(logger *log.Logger, s3Client *s3.ClientHolder, config *config.Config, systemSettingRepo *pg.SystemSettingRepo) *FileUsecase {
	return &FileUsecase{
		s3Client:          s3Client,
		logger:            logger.WithModule("usecase.file"),
		config:            config,
		systemSettingRepo: systemSettingRepo,
		httpClient: &http.Client{
			Transport: &http.Transport{},
			CheckRedirect: func(req *http.Request, via []*http.Request) error {
				// Prevent redirects to bypass SSRF checks
				return http.ErrUseLastResponse
			},
		},
	}
}

func (u *FileUsecase) UploadFileGetUrl(ctx context.Context, kbID string, file *multipart.FileHeader) (string, error) {
	key, err := u.UploadFile(ctx, kbID, file)
	if err != nil {
		return "", err
	}
	return u.s3Client.PublicURL(key), nil
}

func (u *FileUsecase) UploadBytesGetUrl(ctx context.Context, kbID, filename string, data []byte) (string, error) {
	key, err := u.UploadFileFromBytes(ctx, kbID, filename, data)
	if err != nil {
		return "", err
	}
	return u.s3Client.PublicURL(key), nil
}

func (u *FileUsecase) UploadFile(ctx context.Context, kbID string, file *multipart.FileHeader) (string, error) {
	return u.uploadFile(ctx, kbID, file, false)
}

// UploadImageFile 校验图片真实内容，按嗅探结果存储对象类型，大小上限 10 MiB
func (u *FileUsecase) UploadImageFile(ctx context.Context, kbID string, file *multipart.FileHeader) (string, error) {
	if file.Size > MaxUploadImageSize {
		return "", fmt.Errorf("image size exceeds 10 MiB limit")
	}
	return u.uploadFile(ctx, kbID, file, true)
}

func (u *FileUsecase) uploadFile(ctx context.Context, kbID string, file *multipart.FileHeader, imageOnly bool) (string, error) {
	src, err := file.Open()
	if err != nil {
		return "", fmt.Errorf("failed to open file: %w", err)
	}
	defer src.Close()

	ext := strings.ToLower(filepath.Ext(file.Filename))
	originalExt := ext
	if imageOnly && !utils.IsImageFile(file.Filename) {
		return "", fmt.Errorf("unsupported image extension: %s", ext)
	}

	size := file.Size

	body := io.Reader(src)
	// 对象类型由服务器依据扩展名推导，不信任客户端提交的 Content-Type
	contentType := mime.TypeByExtension(ext)
	if contentType == "" {
		contentType = "application/octet-stream"
	}
	// 内容嗅探仅作用于图片后缀：HTML 伪装 .jpg 的匿名攻击链（上游 #1845）
	// 经 share 端 IsImageFile 白名单进入，嗅探可全部拦截；非图片后缀是
	// 文档导入的正常路径（pdf/docx/zip 等），保持黑名单行为。
	// imageOnly 时不问后缀一律嗅探，按真实内容改写扩展名与对象类型
	if imageOnly || utils.IsSupportedImageExt(ext) {
		head := make([]byte, 512)
		n, err := src.Read(head)
		if err != nil && err != io.EOF {
			return "", fmt.Errorf("failed to read file head: %w", err)
		}
		sniffed := utils.SniffImageContentType(head[:n])
		if sniffed == "" {
			return "", fmt.Errorf("file content is not a supported image: %s", file.Filename)
		}
		if imageOnly {
			contentType = sniffed
			ext = uploadImageExtension(sniffed)
		}
		body = io.MultiReader(bytes.NewReader(head[:n]), src)
	}

	// imageOnly 时改写后的扩展名也要经过黑名单校验
	if err := u.checkDeniedExtension(ctx, originalExt, ext); err != nil {
		return "", err
	}

	filename := fmt.Sprintf("%s/%s%s", kbID, uuid.New().String(), ext)

	resp, err := u.s3Client.PutObject(
		ctx,
		filename,
		body,
		size,
		minio.PutObjectOptions{
			ContentType: contentType,
			UserMetadata: map[string]string{
				"originalname": file.Filename,
			},
		},
	)
	if err != nil {
		return "", fmt.Errorf("upload failed: %w", err)
	}

	return resp.Key, nil
}

func uploadImageExtension(contentType string) string {
	switch contentType {
	case "image/jpeg":
		return ".jpg"
	case "image/png":
		return ".png"
	case "image/webp":
		return ".webp"
	default:
		return ""
	}
}

func (u *FileUsecase) UploadFileFromBytes(ctx context.Context, kbID string, filename string, fileBytes []byte) (string, error) {
	// Create a reader from the byte slice
	reader := bytes.NewReader(fileBytes)

	ext := strings.ToLower(filepath.Ext(filename))

	// Check denied extensions
	if err := u.checkDeniedExtension(ctx, ext); err != nil {
		return "", err
	}

	s3Filename := fmt.Sprintf("%s/%s%s", kbID, uuid.New().String(), ext)

	size := int64(len(fileBytes))

	contentType := mime.TypeByExtension(ext)
	if contentType == "" {
		// Fallback content type if extension not recognized
		contentType = "application/octet-stream"
	}

	// 图片后缀必须携带真实图片内容，防止伪装图片后缀的文本进入静态资源
	if utils.IsSupportedImageExt(ext) && utils.SniffImageContentType(fileBytes) == "" {
		return "", fmt.Errorf("file content is not a supported image: %s", filename)
	}

	resp, err := u.s3Client.PutObject(
		ctx,
		s3Filename,
		reader,
		size,
		minio.PutObjectOptions{
			ContentType: contentType,
			UserMetadata: map[string]string{
				"originalname": filename,
			},
		},
	)
	if err != nil {
		return "", fmt.Errorf("upload failed: %w", err)
	}

	return resp.Key, nil
}

func (u *FileUsecase) UploadFileFromReader(
	ctx context.Context,
	kbID string,
	filename string,
	reader io.Reader,
	size int64, // 必须提供对象大小
) (string, error) {
	// 生成唯一文件名
	ext := strings.ToLower(filepath.Ext(filename))

	// Check denied extensions
	if err := u.checkDeniedExtension(ctx, ext); err != nil {
		return "", err
	}

	s3Filename := fmt.Sprintf("%s/%s%s", kbID, uuid.New().String(), ext)

	// 获取内容类型
	contentType := mime.TypeByExtension(ext)
	if contentType == "" {
		contentType = "application/octet-stream" // 默认类型
	}

	// 上传到 S3
	_, err := u.s3Client.PutObject(
		ctx,
		s3Filename,
		reader,
		size, // 必须提供对象大小
		minio.PutObjectOptions{
			ContentType: contentType,
			UserMetadata: map[string]string{
				"originalname": filename,
			},
		},
	)
	if err != nil {
		return "", fmt.Errorf("S3 upload failed: %w", err)
	}

	return s3Filename, nil
}

func (u *FileUsecase) AnyDocUploadFile(ctx context.Context, file *multipart.FileHeader, path string) (string, error) {
	src, err := file.Open()
	if err != nil {
		return "", fmt.Errorf("failed to open file: %w", err)
	}
	defer src.Close()

	ext := strings.ToLower(filepath.Ext(file.Filename))

	// Check denied extensions
	if err := u.checkDeniedExtension(ctx, ext); err != nil {
		return "", err
	}

	size := file.Size

	// 对象类型由服务器依据存储路径的扩展名推导，不信任客户端提交的 Content-Type
	contentType := mime.TypeByExtension(filepath.Ext(path))
	if contentType == "" {
		contentType = "application/octet-stream"
	}

	resp, err := u.s3Client.PutObject(
		ctx,
		path,
		src,
		size,
		minio.PutObjectOptions{
			ContentType: contentType,
			UserMetadata: map[string]string{
				"originalname": file.Filename,
			},
		},
	)
	if err != nil {
		return "", fmt.Errorf("upload failed: %w", err)
	}

	return resp.Key, nil
}

func (u *FileUsecase) UploadFileByUrl(ctx context.Context, kbID string, fileURL string) (string, error) {
	return u.UploadFileByUrlWithReferer(ctx, kbID, fileURL, "")
}

func (u *FileUsecase) UploadFileByUrlWithReferer(ctx context.Context, kbID string, fileURL string, referer string) (string, error) {
	downloadCtx, cancel := context.WithTimeout(ctx, remoteDownloadTimeout)
	defer cancel()

	// Validate URL to prevent SSRF attacks
	validatedIPs, err := utils.ResolveURLForSSRFWithContext(downloadCtx, fileURL)
	if err != nil {
		return "", err
	}

	req, err := http.NewRequestWithContext(downloadCtx, http.MethodGet, fileURL, nil)
	if err != nil {
		return "", fmt.Errorf("failed to create request: %w", err)
	}
	if referer != "" {
		req.Header.Set("Referer", referer)
		req.Header.Set("User-Agent", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
		req.Header.Set("Accept", "image/avif,image/webp,image/apng,image/*,*/*;q=0.8")
	}

	client := u.httpClientForIPs(validatedIPs)
	defer client.CloseIdleConnections()
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("failed to download file: %w", err)
	}
	defer resp.Body.Close()

	// Reject redirects so every target must pass SSRF validation explicitly.
	if resp.StatusCode >= 300 && resp.StatusCode < 400 {
		return "", fmt.Errorf("redirects are not allowed for security reasons")
	}

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("failed to download file, status: %d", resp.StatusCode)
	}

	const maxRemoteFileSize = 50 * 1024 * 1024 // 50MB
	lr := io.LimitReader(resp.Body, maxRemoteFileSize+1)
	data, err := io.ReadAll(lr)
	if err != nil {
		return "", fmt.Errorf("failed to read response body: %w", err)
	}
	if len(data) > maxRemoteFileSize {
		return "", fmt.Errorf("failed to read response body: file size exceeds limit of %d bytes", maxRemoteFileSize)
	}

	// Derive the stored type from the downloaded bytes. A remote URL path and
	// Content-Type can both be chosen by the attacker and must not determine
	// the extension that later controls browser handling.
	contentType, ext, err := safeRemoteContentType(data)
	if err != nil {
		return "", err
	}

	if err := u.checkDeniedExtension(ctx, ext); err != nil {
		return "", err
	}

	s3Filename := fmt.Sprintf("%s/%s%s", kbID, uuid.New().String(), ext)

	putResp, err := u.s3Client.PutObject(
		ctx,
		s3Filename,
		bytes.NewReader(data),
		int64(len(data)),
		minio.PutObjectOptions{
			ContentType: contentType,
		},
	)
	if err != nil {
		return "", fmt.Errorf("upload failed: %w", err)
	}

	return putResp.Key, nil
}

func safeRemoteContentType(data []byte) (string, string, error) {
	detected := http.DetectContentType(data)
	mediaType, _, err := mime.ParseMediaType(detected)
	if err != nil {
		return "", "", fmt.Errorf("unsupported remote file type")
	}

	switch mediaType {
	case "image/jpeg":
		return mediaType, ".jpg", nil
	case "image/png":
		return mediaType, ".png", nil
	case "image/gif":
		return mediaType, ".gif", nil
	case "image/webp":
		return mediaType, ".webp", nil
	default:
		return "", "", fmt.Errorf("unsupported remote file type: %s", mediaType)
	}
}

func (u *FileUsecase) httpClientForIPs(ips []net.IP) *http.Client {
	baseTransport := u.httpClient.Transport.(*http.Transport)
	transport := baseTransport.Clone()
	transport.DisableKeepAlives = true
	transport.DialContext = dialApprovedIPs(ips)

	return &http.Client{
		Transport:     transport,
		CheckRedirect: u.httpClient.CheckRedirect,
	}
}

func dialApprovedIPs(ips []net.IP) func(context.Context, string, string) (net.Conn, error) {
	return func(ctx context.Context, _, address string) (net.Conn, error) {
		_, port, err := net.SplitHostPort(address)
		if err != nil {
			return nil, fmt.Errorf("invalid target address: %w", err)
		}

		dialDeadline := time.Now().Add(approvedIPDialTimeout)
		if deadline, ok := ctx.Deadline(); ok && deadline.Before(dialDeadline) {
			dialDeadline = deadline
		}

		dialer := net.Dialer{}
		var lastErr error
		for _, ip := range ips {
			remaining := time.Until(dialDeadline)
			if remaining <= 0 {
				break
			}
			attemptTimeout := min(remaining, approvedIPDialAttemptTimeout)
			attemptCtx, cancel := context.WithTimeout(ctx, attemptTimeout)
			conn, err := dialer.DialContext(attemptCtx, "tcp", net.JoinHostPort(ip.String(), port))
			cancel()
			if err == nil {
				return conn, nil
			}
			lastErr = err
		}

		if lastErr == nil {
			return nil, fmt.Errorf("no approved IP addresses available")
		}
		return nil, fmt.Errorf("failed to connect to approved IP addresses: %w", lastErr)
	}
}

// checkDeniedExtension checks if the file extension is in the denied list
func (u *FileUsecase) checkDeniedExtension(ctx context.Context, extensions ...string) error {
	// Get denied extensions from system settings
	setting, err := u.systemSettingRepo.GetSystemSetting(ctx, consts.SystemSettingUpload)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		u.logger.Error("failed to get upload denied extensions setting", "error", err)
		return nil // Don't block upload if we can't read settings
	}

	var deniedSetting domain.UploadDeniedExtensionsSetting
	if err := json.Unmarshal(setting.Value, &deniedSetting); err != nil {
		u.logger.Error("failed to unmarshal denied extensions setting", "error", err)
		return nil // Don't block upload if settings are malformed
	}

	// Check if extension is denied
	for _, extension := range extensions {
		ext := strings.TrimPrefix(extension, ".")
		if ext == "" {
			continue
		}
		for _, deniedExt := range deniedSetting.DeniedExtensions {
			if strings.EqualFold(ext, deniedExt) {
				return fmt.Errorf("file extension '.%s' is not allowed for upload", ext)
			}
		}
	}

	return nil
}
