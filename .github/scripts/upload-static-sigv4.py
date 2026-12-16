# SigV4 直传目录到 S3 兼容桶（python3 标准库实现 AWS SigV4 签名，无第三方依赖）
# 用法：python3 -I upload-static-sigv4.py <本地目录> <桶内目标路径>
# 依赖环境变量：S3_ACCESS_KEY / S3_SECRET_KEY / S3_ENDPOINT / S3_BUCKET
# 桶需允许匿名 GET（public-read/download policy），签名 PUT 上传
import hashlib
import hmac
import os
import sys
from datetime import datetime, timezone
from urllib.parse import quote

import urllib.request

SRC_DIR = sys.argv[1]
DEST_BASE = sys.argv[2].strip("/")
AK = os.environ["S3_ACCESS_KEY"]
SK = os.environ["S3_SECRET_KEY"]
EP = os.environ["S3_ENDPOINT"]
BUCKET = os.environ["S3_BUCKET"]
REGION = os.environ.get("S3_REGION", "us-east-1")

HOST = f"{BUCKET}.{EP}"
URL_BASE = f"https://{HOST}"


def sign(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode(), hashlib.sha256).digest()


def sigv4_headers(method: str, path: str, payload_hash: str, now: datetime) -> dict:
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = now.strftime("%Y%m%d")
    canonical_headers = (
        f"host:{HOST}\nx-amz-content-sha256:{payload_hash}\n"
        f"x-amz-date:{amz_date}\n"
    )
    canonical_request = (
        f"{method}\n/{path}\n\n{canonical_headers}\n"
        "x-amz-content-sha256;x-amz-date\n" + payload_hash
    )
    scope = f"{date_stamp}/{REGION}/s3/aws4_request"
    string_to_sign = (
        "AWS4-HMAC-SHA256\n" + amz_date + "\n" + scope + "\n"
        + hashlib.sha256(canonical_request.encode()).hexdigest()
    )
    # SigV4 派生链：逐级 HMAC，key 从第二轮起为 bytes（不可再 encode）
    k_date = hmac.new(("AWS4" + SK).encode(), date_stamp.encode(), hashlib.sha256).digest()
    k_region = hmac.new(k_date, REGION.encode(), hashlib.sha256).digest()
    k_service = hmac.new(k_region, b"s3", hashlib.sha256).digest()
    k_signing = hmac.new(k_service, b"aws4_request", hashlib.sha256).digest()
    signature = hmac.new(k_signing, string_to_sign.encode(), hashlib.sha256).hexdigest()
    return {
        "Authorization": (
            f"AWS4-HMAC-SHA256 Credential={AK}/{scope}, "
            f"SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature={signature}"
        ),
        "x-amz-content-sha256": payload_hash,
        "x-amz-date": amz_date,
    }


def main() -> None:
    now = datetime.now(timezone.utc)
    total = 0
    failed = 0
    for root, _dirs, files in os.walk(SRC_DIR):
        for name in sorted(files):
            local = os.path.join(root, name)
            rel = os.path.relpath(local, SRC_DIR).replace(os.sep, "/")
            key = f"{DEST_BASE}/{rel}".replace("//", "/")
            payload_hash = hashlib.sha256(open(local, "rb").read()).hexdigest()
            headers = sigv4_headers("PUT", f"/{BUCKET}/{key}", payload_hash, now)
            req = urllib.request.Request(
                f"{URL_BASE}/{BUCKET}/{key}", data=open(local, "rb").read(),
                headers=headers, method="PUT",
            )
            try:
                with urllib.request.urlopen(req, timeout=120) as resp:
                    if resp.status == 200:
                        total += 1
                    else:
                        print(f"FAIL {key} -> {resp.status}", file=sys.stderr)
                        failed += 1
            except Exception as e:
                print(f"FAIL {key} -> {e}", file=sys.stderr)
                failed += 1
    print(f"上传完成：{total} 成功，{failed} 失败")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
