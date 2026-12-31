#!/usr/bin/env bash
# Publish the SPA to the private S3 bucket behind CloudFront.
#
# The distribution serves https://golemetry-web.nexumbra.eu and proxies
# /api/* to the Golemetry API with the key injected as an origin header, so
# the browser never sees the upstream host or the key.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STACK="${STACK:-golemetry-web-cdn}"
REGION="${REGION:-us-east-1}"
DIST_DIR="$ROOT/dist"

if [ ! -f "$DIST_DIR/index.html" ]; then
  echo "dist/index.html not found — run npm run build first" >&2
  exit 1
fi

STACK_OUTPUTS="$(aws cloudformation describe-stacks --region "$REGION" --stack-name "$STACK" \
  --query "Stacks[0].Outputs[?OutputKey=='BucketName'||OutputKey=='DistributionId'].[OutputKey,OutputValue]" \
  --output text)"
BUCKET="$(printf '%s\n' "$STACK_OUTPUTS" | awk '$1 == "BucketName" { print $2; exit }')"
DISTRIBUTION="$(printf '%s\n' "$STACK_OUTPUTS" | awk '$1 == "DistributionId" { print $2; exit }')"

if [ -z "$BUCKET" ] || [ "$BUCKET" = "None" ] || [ -z "$DISTRIBUTION" ] || [ "$DISTRIBUTION" = "None" ]; then
  echo "could not read BucketName/DistributionId from stack $STACK" >&2
  exit 1
fi

# Hashed assets are immutable and content-addressed, so --size-only skips
# re-uploading unchanged files on slow links. Unhashed root files are
# excluded here and uploaded below with short cache headers; new files added
# under public/ (including subdirectories) are picked up automatically.
aws s3 sync "$DIST_DIR/" "s3://$BUCKET/" --delete \
  --exclude "*.html" \
  --exclude "manifest.webmanifest" \
  --exclude "icon.svg" \
  --exclude "icon-192.png" \
  --exclude "icon-512.png" \
  --exclude "logo.png" \
  --exclude "ads.txt" \
  --exclude "app-ads.txt" \
  --exclude "robots.txt" \
  --exclude "sitemap.xml" \
  --exclude "llms.txt" \
  --exclude "llms-full.txt" \
  --exclude "favicon.ico" \
  --size-only \
  --cache-control "public,max-age=31536000,immutable" \
  --only-show-errors

# Small unhashed root files are always uploaded (cache headers vary per
# file). Run them in parallel: on a slow uplink per-request latency dominates.
export DIST_DIR BUCKET
find "$DIST_DIR" -maxdepth 1 -type f -printf '%f\n' | while IFS= read -r file; do
  case "$file" in
    *.html | manifest.webmanifest | ads.txt | app-ads.txt | robots.txt | sitemap.xml | llms.txt | llms-full.txt) cache="public,max-age=300" ;;
    *) cache="public,max-age=86400" ;;
  esac
  printf '%s\t%s\n' "$file" "$cache"
done | xargs -r -P 4 -n 2 bash -c '
  aws s3 cp "$DIST_DIR/$1" "s3://$BUCKET/$1" --cache-control "$2" --only-show-errors
' _

aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" --paths "/*" >/dev/null
echo "deployed to https://golemetry-web.nexumbra.eu (bucket $BUCKET, distribution $DISTRIBUTION)"
