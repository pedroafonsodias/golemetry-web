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

BUCKET="$(aws cloudformation describe-stacks --region "$REGION" --stack-name "$STACK" \
  --query "Stacks[0].Outputs[?OutputKey=='BucketName'].OutputValue" --output text)"
DISTRIBUTION="$(aws cloudformation describe-stacks --region "$REGION" --stack-name "$STACK" \
  --query "Stacks[0].Outputs[?OutputKey=='DistributionId'].OutputValue" --output text)"

if [ -z "$BUCKET" ] || [ "$BUCKET" = "None" ] || [ -z "$DISTRIBUTION" ] || [ "$DISTRIBUTION" = "None" ]; then
  echo "could not read BucketName/DistributionId from stack $STACK" >&2
  exit 1
fi

# Hashed assets are immutable; the shell and manifest are not.
aws s3 sync "$DIST_DIR/" "s3://$BUCKET/" --delete \
  --exclude "*.html" \
  --exclude "manifest.webmanifest" \
  --exclude "icon.svg" \
  --exclude "icon-192.png" \
  --exclude "icon-512.png" \
  --exclude "ads.txt" \
  --exclude "app-ads.txt" \
  --exclude "robots.txt" \
  --exclude "sitemap.xml" \
  --exclude "favicon.ico" \
  --cache-control "public,max-age=31536000,immutable" \
  --only-show-errors

for file in index.html privacy.html guide.html faq.html about.html responsible-gambling.html manifest.webmanifest icon.svg icon-192.png icon-512.png favicon.ico ads.txt app-ads.txt robots.txt sitemap.xml; do
  [ -f "$DIST_DIR/$file" ] || continue
  case "$file" in
    index.html | privacy.html | guide.html | faq.html | about.html | responsible-gambling.html) cache="public,max-age=300" ;;
    manifest.webmanifest | ads.txt | app-ads.txt | robots.txt | sitemap.xml) cache="public,max-age=300" ;;
    *) cache="public,max-age=86400" ;;
  esac
  aws s3 cp "$DIST_DIR/$file" "s3://$BUCKET/$file" --cache-control "$cache" --only-show-errors
done

aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" --paths "/*" >/dev/null
echo "deployed to https://golemetry-web.nexumbra.eu (bucket $BUCKET, distribution $DISTRIBUTION)"
