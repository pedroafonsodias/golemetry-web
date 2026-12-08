#!/usr/bin/env bash
# Publish the built SPA on the Gitea host.
#
# - /var/www/golemetry-web              live site (nginx :8096)
# - /var/www/golemetry-web-builds/      versioned tarballs, last five kept
#
# Run from the repository root after `npm run build`.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST="$ROOT/dist"
TARGET="/var/www/golemetry-web"
BUILDS="/var/www/golemetry-web-builds"
SHA="${GITHUB_SHA:-$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || echo manual)}"
SHORT="${SHA:0:12}"

if [ ! -f "$DIST/index.html" ]; then
  echo "dist/index.html not found — run npm run build first" >&2
  exit 1
fi

sudo mkdir -p "$TARGET" "$BUILDS"
sudo rsync -a --delete "$DIST/" "$TARGET/"
sudo tar -C "$DIST" -czf "$BUILDS/golemetry-web-${SHORT}.tar.gz" .
sudo find "$BUILDS" -name 'golemetry-web-*.tar.gz' -printf '%T@ %p\n' \
  | sort -rn | tail -n +6 | cut -d' ' -f2- | xargs -r sudo rm -f

if [ ! -f /etc/nginx/sites-enabled/golemetry-web ]; then
  sudo tee /etc/nginx/sites-enabled/golemetry-web >/dev/null <<'CONF'
# golemetry-web — static SPA built by Gitea Actions.
server {
    listen 8096;
    listen [::]:8096;
    server_name _;

    root /var/www/golemetry-web;
    index index.html;

    # Hashed assets can be cached forever.
    location /assets/ {
        try_files $uri =404;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location = /index.html {
        add_header Cache-Control "no-cache, must-revalidate";
    }

    # SPA fallback for client-side routes.
    location / {
        try_files $uri $uri/ /index.html;
    }
}
CONF
fi

sudo nginx -t
sudo systemctl reload nginx

IP="$(hostname -I | awk '{print $1}')"
echo "deployed ${SHORT} to http://${IP}:8096 (archive ${BUILDS}/golemetry-web-${SHORT}.tar.gz)"
