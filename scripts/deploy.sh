#!/usr/bin/env bash
# Publish the built SPA and the API proxy on the Gitea host.
#
# - /var/www/golemetry-web              live site
# - nginx :8096                         LAN
# - nginx :9443                         CloudFront origin (SNI vhost)
# - /opt/golemetry-web/proxy.mjs        BFF that injects the upstream key
# - /etc/golemetry-web/api.env          root-only key (never in the repo)
# - /var/www/golemetry-web-builds/      versioned tarballs, last five kept
#
# Run from the repository root after `npm run build`.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST="$ROOT/dist"
TARGET="/var/www/golemetry-web"
BUILDS="/var/www/golemetry-web-builds"
PROXY_DIR="/opt/golemetry-web"
ENV_DIR="/etc/golemetry-web"
CERT="/etc/letsencrypt/live/golemetry-web.nexumbra.eu"
SHA="${GITHUB_SHA:-$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || echo manual)}"
SHORT="${SHA:0:12}"

if [ ! -f "$DIST/index.html" ]; then
  echo "dist/index.html not found — run npm run build first" >&2
  exit 1
fi

# ── 1. API proxy (BFF) ───────────────────────────────────────────────────────
sudo install -d -m 0755 "$PROXY_DIR" "$ENV_DIR"
sudo install -m 0644 "$ROOT/server/proxy.mjs" "$PROXY_DIR/proxy.mjs"

if [ -n "${GOLEMETRY_API_KEY:-}" ]; then
  sudo install -m 0600 /dev/null "$ENV_DIR/api.env"
  sudo tee "$ENV_DIR/api.env" >/dev/null <<EOF
GOLEMETRY_API_KEY=${GOLEMETRY_API_KEY}
GOLEMETRY_API_BASE=${GOLEMETRY_API_BASE:-https://golemetry.nexumbra.eu}
PORT=8097
HOST=127.0.0.1
EOF
fi

if [ ! -f "$ENV_DIR/api.env" ]; then
  echo "missing $ENV_DIR/api.env and GOLEMETRY_API_KEY is not set" >&2
  exit 1
fi

sudo install -m 0644 "$ROOT/deploy/golemetry-web-api.service" /etc/systemd/system/golemetry-web-api.service
sudo systemctl daemon-reload
sudo systemctl enable golemetry-web-api.service >/dev/null 2>&1 || true
sudo systemctl restart golemetry-web-api.service
if ! sudo systemctl is-active --quiet golemetry-web-api.service; then
  echo "golemetry-web-api.service failed to start" >&2
  sudo journalctl -u golemetry-web-api.service -n 20 --no-pager >&2 || true
  exit 1
fi

# ── 2. Static site ───────────────────────────────────────────────────────────
sudo mkdir -p "$TARGET" "$BUILDS"
sudo rsync -a --delete "$DIST/" "$TARGET/"
sudo tar -C "$DIST" -czf "$BUILDS/golemetry-web-${SHORT}.tar.gz" .
sudo find "$BUILDS" -name 'golemetry-web-*.tar.gz' -printf '%T@ %p\n' \
  | sort -rn | tail -n +6 | cut -d' ' -f2- | xargs -r sudo rm -f

# ── 3. nginx: LAN (8096) ─────────────────────────────────────────────────────
sudo tee /etc/nginx/sites-enabled/golemetry-web >/dev/null <<'CONF'
# golemetry-web — static SPA built by Gitea Actions (LAN).
server {
    listen 8096;
    listen [::]:8096;
    server_name _;

    root /var/www/golemetry-web;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:8097/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 30s;
    }

    location /assets/ {
        try_files $uri =404;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location = /index.html {
        add_header Cache-Control "no-cache, must-revalidate";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
CONF

# ── 4. nginx: CloudFront origin (9443, SNI) ──────────────────────────────────
if sudo test -f "$CERT/fullchain.pem"; then
  sudo tee /etc/nginx/sites-enabled/golemetry-web-origin >/dev/null <<CONF
# CloudFront origin for golemetry-web.nexumbra.eu.
server {
    listen 9443 ssl;
    listen [::]:9443 ssl;
    server_name golemetry-web.nexumbra.eu origin.golemetry-web.nexumbra.eu;

    ssl_certificate     $CERT/fullchain.pem;
    ssl_certificate_key $CERT/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;
    add_header Strict-Transport-Security "max-age=31536000" always;

    root /var/www/golemetry-web;
    index index.html;
    client_max_body_size 5m;

    location /api/ {
        proxy_pass http://127.0.0.1:8097/;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 30s;
    }

    location /assets/ {
        try_files \$uri =404;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location = /index.html {
        add_header Cache-Control "no-cache, must-revalidate";
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
CONF
else
  echo "warning: $CERT not found — CloudFront origin vhost not installed"
  sudo rm -f /etc/nginx/sites-enabled/golemetry-web-origin
fi

sudo nginx -t
sudo systemctl reload nginx

IP="$(hostname -I | awk '{print $1}')"
echo "deployed ${SHORT} to http://${IP}:8096 (archive ${BUILDS}/golemetry-web-${SHORT}.tar.gz)"
