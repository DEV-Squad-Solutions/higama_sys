#!/usr/bin/env bash
# ============================================================
# بديل بدون SSH: يبني باكدج ZIP جاهز للرفع من hPanel File Manager
#   ./package.sh                 # بدون vendor (لو هتركّب composer على السيرفر)
#   ./package.sh --with-vendor   # مع vendor (مفيد لو مفيش composer)
# الناتج: deploy/hostinger/hostinger-deploy.zip
# ============================================================
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
OUT="$HERE/hostinger-deploy.zip"
WITH_VENDOR=0
[[ "${1:-}" == "--with-vendor" ]] && WITH_VENDOR=1

log() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }

log "بناء الواجهة"
( cd "$ROOT/frontend" && npm run build )

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

log "تجهيز public_html"
mkdir -p "$STAGE/public_html/v2"
rsync -a "$ROOT/frontend/dist/" "$STAGE/public_html/"
cp "$HERE/public_html.htaccess" "$STAGE/public_html/.htaccess"
rsync -a --exclude='storage' "$ROOT/backend/public/" "$STAGE/public_html/v2/"

cat > "$STAGE/public_html/v2/index.php" <<'PHP'
<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

// backend مجلد شقيق لـ public_html (ارفع الـ zip في المجلد الأب لـ public_html)
$base = dirname(__DIR__, 2).'/backend';

if (file_exists($maintenance = $base.'/storage/framework/maintenance.php')) {
    require $maintenance;
}

require $base.'/vendor/autoload.php';

/** @var Application $app */
$app = require_once $base.'/bootstrap/app.php';

$app->handleRequest(Request::capture());
PHP

log "تجهيز backend"
mkdir -p "$STAGE/backend"
rsync -a \
  --exclude='.env' --exclude='.env.*' --exclude='.git/' --exclude='node_modules/' \
  --exclude='vendor/' --exclude='database/*.sqlite' --exclude='storage/app/public/*' \
  --exclude='storage/app/private/*' --exclude='storage/logs/*' \
  --exclude='storage/framework/cache/*' --exclude='storage/framework/sessions/*' \
  --exclude='storage/framework/views/*' --exclude='bootstrap/cache/*.php' \
  --exclude='public/storage' --exclude='tests/' --exclude='.phpunit.cache' \
  "$ROOT/backend/" "$STAGE/backend/"

mkdir -p "$STAGE/backend/storage/app/public" "$STAGE/backend/storage/app/private" \
  "$STAGE/backend/storage/framework/cache/data" "$STAGE/backend/storage/framework/sessions" \
  "$STAGE/backend/storage/framework/views" "$STAGE/backend/storage/logs" \
  "$STAGE/backend/bootstrap/cache" "$STAGE/backend/database"

if [[ "$WITH_VENDOR" == "1" ]]; then
  log "إضافة vendor (composer install --no-dev محلياً)"
  ( cd "$ROOT/backend" && composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction >/dev/null )
  rsync -a "$ROOT/backend/vendor/" "$STAGE/backend/vendor/"
fi

log "إنشاء ZIP"
rm -f "$OUT"
( cd "$STAGE" && zip -qr "$OUT" backend public_html )

printf '\n\033[1;32mتم: %s\033[0m\n' "$OUT"
cat <<'DONE'
الخطوات:
  1) من hPanel > File Manager ارفع الـ zip في المجلد الأب لـ public_html
     (مثال: /home/uXXXX/domains/DOMAIN/  أو  /home/uXXXX/).
  2) Extract هنا، بحيث يبقى عندك: backend/ و public_html/ كمجلدين متجاورين.
  3) اعمل .env داخل backend من deploy.env.example (أو انسخ القيم من README).
  4) شغّل من SSH:
       cd ~/domains/DOMAIN/backend
       php artisan key:generate --force
       php artisan migrate --force
       php artisan config:cache
     (أو استخدم deploy.sh بدل الخطوات دي)
DONE
