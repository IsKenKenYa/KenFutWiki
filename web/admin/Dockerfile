# 固定到已包含 2026-11 安全修复（nginx2root / CVE-2026-123007 等）的 stable 版本，
# 升级时需核对 https://nginx.org/en/security_advisories.html
FROM nginx:1.30.7-alpine
COPY dist /opt/frontend/dist
COPY server.conf /etc/nginx/conf.d/server.conf
COPY nginx.conf /etc/nginx/nginx.conf
COPY ssl /etc/nginx/ssl
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]