# SigV4 直传目录到 S3 桶（curl --aws-sigv4，无需 boto3/mc）
# 用法：./upload-static-sigv4.sh <本地目录> <桶内目标路径> [Content-Type根]
# 依赖环境变量：S3_ACCESS_KEY / S3_SECRET_KEY / S3_ENDPOINT / S3_BUCKET
# 目标桶需允许匿名读（public-read/download policy）
set -euo pipefail
SRC_DIR="${1:?用法: $0 <本地目录> <桶内路径> [默认Content-Type]}"
DEST_BASE="${2:?用法: $0 <本地目录> <桶内路径> [默认Content-Type]}"
DEFAULT_CT="${3:-application/octet-stream}"
AK="${S3_ACCESS_KEY:?S3_ACCESS_KEY 未设置}"
SK="${S3_SECRET_KEY:?S3_SECRET_KEY 未设置}"
EP="${S3_ENDPOINT:?S3_ENDPOINT 未设置}"
BUCKET="${S3_BUCKET:?S3_BUCKET 未设置}"
BASE="https://$EP/$BUCKET"

count=0
fail=0
# 递归遍历：对每个文件 SigV4 PUT（保留相对路径）
while IFS= read -r f; do
  rel="${f#$SRC_DIR/}"
  case "$rel" in
    *.woff2) ct="font/woff2" ;;
    *.ttf)   ct="font/ttf" ;;
    *.txt)   ct="text/plain; charset=utf-8" ;;
    *.css)   ct="text/css" ;;
    *.js)    ct="application/javascript" ;;
    *.json)  ct="application/json" ;;
    *.map)   ct="application/json" ;;
    *)       ct="$DEFAULT_CT" ;;
  esac
  # 偶发 TLS/网络抖动（curl exit 35）自动重试；curl 失败时捕获为 000 由下方统计
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 120 \
    --connect-timeout 20 --retry 3 --retry-delay 2 --retry-all-errors \
    --aws-sigv4 "aws:amz:us-east-1:s3" --user "$AK:$SK" \
    -X PUT -H "Content-Type: $ct" -T "$f" "$BASE/$DEST_BASE/$rel" || echo 000)
  if [ "$code" = "200" ]; then
    count=$((count + 1))
  else
    echo "FAIL $rel -> $code"
    fail=$((fail + 1))
  fi
done < <(find "$SRC_DIR" -type f | sort)

echo "完成：$count 成功，$fail 失败"
[ "$fail" = "0" ]
