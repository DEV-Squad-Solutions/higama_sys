#!/usr/bin/env bash
# ============================================================
# نشر higama_sys على Hostinger Shared Hosting عبر SSH
# الاستخدام:
#   cp deploy.env.example deploy.env   # وعدّل القيم
#   ./deploy.sh                        # يسأل تأكيد قبل التنفيذ
#   ./deploy.sh -y                     # بدون تأكيد
# ============================================================
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
ENVFILE="${ENVFILE:-$HERE/deploy.env}"
ASSUME_YES=0
CLI_SKIP_BUILD=0
for arg in "$@"; do
  case "$arg" in
    -y|--yes)       ASSUME_YES=1 ;;
    --skip-build)   CLI_SKIP_BUILD=1 ;;
    *) echo "خيار غير معروف: $arg"; exit 1 ;;
  esac
done

log()  { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m!!  %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31mXX  %s\033[0m\n' "$*" >&2; exit 1; }

[[ -f "$ENVFILE" ]] || die "مش موجود: $ENVFILE — انسخ deploy.env.example لـ deploy.env واملأه."
# shellcheck disable=SC1090
set -a; source "$ENVFILE"; set +a

: "${SSH_HOST:?SSH_HOST مطلوب}" "${SSH_USER:?SSH_USER مطلوب}" "${DOMAIN:?DOMAIN مطلوب}"
SSH_PORT="${SSH_PORT:-65002}"
SSH_KEY="${SSH_KEY:-}"
DB_CONNECTION="${DB_CONNECTION:-mysql}"
PHP_PREF="${PHP_BIN:-php}"
SCHEME="${SCHEME:-https}"
UPLOAD_VENDOR="${UPLOAD_VENDOR:-0}"
SKIP_BUILD="${SKIP_BUILD:-0}"
[[ "$CLI_SKIP_BUILD" == "1" ]] && SKIP_BUILD=1
SEED_DEMO="${SEED_DEMO:-0}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-3306}"

SSH_OPTS=(-p "$SSH_PORT" -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20)
[[ -n "$SSH_KEY" ]] && SSH_OPTS+=(-i "$SSH_KEY")
SSH=("ssh" "${SSH_OPTS[@]}" "${SSH_USER}@${SSH_HOST}")
SSH_STR="ssh -p $SSH_PORT -o BatchMode=yes -o StrictHostKeyChecking=accept-new"
[[ -n "$SSH_KEY" ]] && SSH_STR+=" -i $SSH_KEY"

remote() { "${SSH[@]}" "$@"; }

log "الاتصال بالسيرفر ${SSH_USER}@${SSH_HOST}:${SSH_PORT}"
REMOTE_HOME="$(remote 'printf %s "$HOME"')" || die "فشل الاتصال بالـ SSH. راجع SSH_HOST/PORT/USER والمفتاح."
log "Remote home = $REMOTE_HOME"

# ── اكتشاف مسارات الموقع ────────────────────────────────────
if [[ -z "${REMOTE_PUBLIC:-}" ]]; then
  if remote "test -d \"\$HOME/domains/$DOMAIN/public_html\""; then
    REMOTE_PUBLIC="$REMOTE_HOME/domains/$DOMAIN/public_html"
  elif remote "test -d \"\$HOME/public_html\""; then
    REMOTE_PUBLIC="$REMOTE_HOME/public_html"
  else
    REMOTE_PUBLIC="$REMOTE_HOME/domains/$DOMAIN/public_html"
  fi
fi
REMOTE_BACKEND="${REMOTE_BACKEND:-$(dirname "$REMOTE_PUBLIC")/backend}"
DOMAIN_NO_WWW="${DOMAIN#www.}"
BASE_URL="$SCHEME://$DOMAIN"

log "لنشر على:
   public_html : $REMOTE_PUBLIC
   backend     : $REMOTE_BACKEND
   domain      : $BASE_URL
   DB          : $DB_CONNECTION ${DB_DATABASE:-}"

if [[ $ASSUME_YES -eq 0 ]]; then
  read -r -p "نكمل؟ [y/N] " ans
  [[ "$ans" =~ ^[yY]$ ]] || die "تم الإلغاء."
fi

# ── 1) بناء الواجهة ─────────────────────────────────────────
if [[ "$SKIP_BUILD" != "1" ]]; then
  log "بناء الواجهة (Vite production)"
  ( cd "$ROOT/frontend" && npm run build )
fi
[[ -f "$ROOT/frontend/dist/index.html" ]] || die "frontend/dist مش موجود — شغّل npm run build."

# ── 2) تجهيز المجلدات على السيرفر ───────────────────────────
log "تجهيز مجلدات السيرفر"
remote "mkdir -p '$REMOTE_BACKEND' '$REMOTE_BACKEND/storage/app/public' '$REMOTE_BACKEND/storage/app/private' \
  '$REMOTE_BACKEND/storage/framework/cache/data' '$REMOTE_BACKEND/storage/framework/sessions' \
  '$REMOTE_BACKEND/storage/framework/views' '$REMOTE_BACKEND/storage/logs' '$REMOTE_BACKEND/bootstrap/cache' \
  '$REMOTE_BACKEND/database' '$REMOTE_PUBLIC/v2'"

# ── 3) اكتشاف PHP + composer ────────────────────────────────
REMOTE_PHP="$(remote "if command -v '$PHP_PREF' >/dev/null 2>&1; then echo '$PHP_PREF'; \
  elif [ -x /opt/alt/php85/usr/bin/php ]; then echo /opt/alt/php85/usr/bin/php; \
  elif [ -x /opt/alt/php84/usr/bin/php ]; then echo /opt/alt/php84/usr/bin/php; \
  elif [ -x /opt/alt/php83/usr/bin/php ]; then echo /opt/alt/php83/usr/bin/php; \
  elif command -v php8.4 >/dev/null 2>&1; then echo php8.4; \
  elif command -v php8.3 >/dev/null 2>&1; then echo php8.3; \
  else echo MISSING; fi")"
[[ "$REMOTE_PHP" == "MISSING" ]] && die "مالقيتش PHP على السيرفر. اختار إصدار PHP من hPanel أو ظبط PHP_BIN."
log "PHP على السيرفر: $REMOTE_PHP ($(remote "'$REMOTE_PHP' -r 'echo PHP_VERSION;'"))"

# ── 4) رفع كود الـ backend ──────────────────────────────────
log "رفع backend (مع الحفاظ على .env و storage و database)"
rsync -az --delete -e "$SSH_STR" \
  --exclude='.env' --exclude='.env.*' --exclude='.git/' --exclude='node_modules/' \
  --exclude='vendor/' --exclude='database/*.sqlite' --exclude='storage/app/public/*' \
  --exclude='storage/app/private/*' --exclude='storage/logs/*' \
  --exclude='storage/framework/cache/*' --exclude='storage/framework/sessions/*' \
  --exclude='storage/framework/views/*' --exclude='bootstrap/cache/*.php' \
  --exclude='public/storage' --exclude='tests/' --exclude='.phpunit.cache' \
  --exclude='*.log' \
  "$ROOT/backend/" "${SSH_USER}@${SSH_HOST}:$REMOTE_BACKEND/"

# ── 5) ملف البيئة ───────────────────────────────────────────
if remote "test -f '$REMOTE_BACKEND/.env'"; then
  log ".env موجود على السيرفر — هسيبه زي ما هو (غيّره يدوياً لو محتاج)"
else
  log "إنشاء .env للإنتاج"
  if [[ "$DB_CONNECTION" == "sqlite" ]]; then
    DB_DATABASE_PATH="$REMOTE_BACKEND/database/database.sqlite"
    remote "touch '$DB_DATABASE_PATH'"
    DB_BLOCK="DB_CONNECTION=sqlite
DB_DATABASE=$DB_DATABASE_PATH"
  else
    : "${DB_DATABASE:?DB_DATABASE مطلوب}" "${DB_USERNAME:?DB_USERNAME مطلوب}"
    _dbpw="${DB_PASSWORD:-}"; _dbpw="${_dbpw//\\/\\\\}"; _dbpw="${_dbpw//\"/\\\"}"; _dbpw="${_dbpw//\$/\\\$}"
    DB_BLOCK="DB_CONNECTION=mysql
DB_HOST=$DB_HOST
DB_PORT=$DB_PORT
DB_DATABASE=$DB_DATABASE
DB_USERNAME=$DB_USERNAME
DB_PASSWORD=\"${_dbpw}\"
DB_CHARSET=utf8mb4
DB_COLLATION=utf8mb4_unicode_ci"
    unset _dbpw
  fi

  # Email, three ways, so the server comes up sending real mail without an admin clicking anything:
  #   1) MAIL_USERNAME + MAIL_PASSWORD -> authenticated SMTP (Gmail, a mail provider).
  #   2) MAIL_MAILER=smtp + MAIL_HOST (no credentials) -> the host's own relay, e.g. alwaysdata:
  #      MAIL_HOST=smtp-<account>.alwaysdata.net MAIL_PORT=587 (STARTTLS, cert matches that name).
  #   3) neither -> mail goes to the log only (dev/offline; never leave production here).
  if [[ -n "${MAIL_USERNAME:-}" && -n "${MAIL_PASSWORD:-}" ]]; then
    _pw="${MAIL_PASSWORD//\\/\\\\}"; _pw="${_pw//\"/\\\"}"; _pw="${_pw//\$/\\\$}"
    MAIL_BLOCK="MAIL_MAILER=smtp
MAIL_HOST=${MAIL_HOST:-smtp.gmail.com}
MAIL_PORT=${MAIL_PORT:-587}
MAIL_ENCRYPTION=${MAIL_ENCRYPTION:-tls}
MAIL_USERNAME=\"${MAIL_USERNAME}\"
MAIL_PASSWORD=\"${_pw}\"
MAIL_FROM_ADDRESS=\"${MAIL_FROM_ADDRESS:-$MAIL_USERNAME}\"
MAIL_FROM_NAME=\"${MAIL_FROM_NAME:-\${APP_NAME}}\""
    unset _pw
  elif [[ "${MAIL_MAILER:-}" == "smtp" && -n "${MAIL_HOST:-}" ]]; then
    MAIL_BLOCK="MAIL_MAILER=smtp
MAIL_HOST=${MAIL_HOST}
MAIL_PORT=${MAIL_PORT:-587}
MAIL_SCHEME=${MAIL_SCHEME:-null}
MAIL_FROM_ADDRESS=\"${MAIL_FROM_ADDRESS:-no-reply@$DOMAIN_NO_WWW}\"
MAIL_FROM_NAME=\"${MAIL_FROM_NAME:-\${APP_NAME}}\""
    log "البريد: SMTP بدون تسجيل دخول عبر $MAIL_HOST:${MAIL_PORT:-587}"
  else
    MAIL_BLOCK="MAIL_MAILER=log
MAIL_FROM_ADDRESS=\"no-reply@$DOMAIN_NO_WWW\"
MAIL_FROM_NAME=\"\${APP_NAME}\""
    log "تنبيه: مفيش إعداد بريد خالص: الإيميلات هتتكتب في اللوج بس — كود التفعيل مش هيوصل"
  fi
  remote "cat > '$REMOTE_BACKEND/.env' && chmod 600 '$REMOTE_BACKEND/.env'" <<ENV
APP_NAME="Elsharawy Recovery"
APP_ENV=production
APP_DEBUG=false
APP_KEY=
APP_URL=$BASE_URL/v2
APP_TIMEZONE=Africa/Cairo
APP_LOCALE=ar
APP_FALLBACK_LOCALE=en

LOG_CHANNEL=stack
LOG_LEVEL=warning

$DB_BLOCK

SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
SESSION_PATH=/
SESSION_DOMAIN=null
SESSION_SECURE_COOKIE=true
SESSION_SAME_SITE=lax

CACHE_STORE=database
QUEUE_CONNECTION=sync
BROADCAST_CONNECTION=log
FILESYSTEM_DISK=public

$MAIL_BLOCK

SANCTUM_EXPIRATION=43200
FRONTEND_URL=$BASE_URL
CORS_ALLOWED_ORIGINS=$BASE_URL,${SCHEME}://www.$DOMAIN_NO_WWW
ENV

  remote "cd '$REMOTE_BACKEND' && '$REMOTE_PHP' artisan key:generate --force --no-interaction"
fi

# ── 6) الاعتماديات ──────────────────────────────────────────
if [[ "$UPLOAD_VENDOR" == "1" ]]; then
  log "رفع vendor من جهازك"
  rsync -az -e "$SSH_STR" "$ROOT/backend/vendor/" "${SSH_USER}@${SSH_HOST}:$REMOTE_BACKEND/vendor/"
else
  if remote "command -v composer >/dev/null 2>&1"; then
    log "composer install على السيرفر"
    remote "cd '$REMOTE_BACKEND' && composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction 2>&1 | tail -n 8"
  elif remote "test -f '$REMOTE_BACKEND/vendor/autoload.php'"; then
    warn "composer مش موجود على السيرفر — هستخدم vendor المرفوع"
  else
    die "composer مش موجود على السيرفر. شغّل: UPLOAD_VENDOR=1 ./deploy.sh"
  fi
fi

# ── 7) قاعدة البيانات ──────────────────────────────────────
log "تشغيل المايغريشن"
MIGRATE_ARGS="--force --no-interaction"
[[ "$SEED_DEMO" == "1" ]] && MIGRATE_ARGS="$MIGRATE_ARGS --seed"
remote "cd '$REMOTE_BACKEND' && '$REMOTE_PHP' artisan migrate $MIGRATE_ARGS"

# ── 8) نشر الواجهة + public بتاع Laravel ───────────────────
log "رفع الواجهة إلى public_html"
rsync -az --delete -e "$SSH_STR" \
  --exclude='v2/' --exclude='.htaccess' --exclude='.well-known/' \
  "$ROOT/frontend/dist/" "${SSH_USER}@${SSH_HOST}:$REMOTE_PUBLIC/"

log "نسخ public بتاع Laravel إلى public_html/v2"
rsync -az --delete -e "$SSH_STR" --exclude='storage' \
  "$ROOT/backend/public/" "${SSH_USER}@${SSH_HOST}:$REMOTE_PUBLIC/v2/"

log "تركيب .htaccess"
rsync -az -e "$SSH_STR" "$HERE/public_html.htaccess" "${SSH_USER}@${SSH_HOST}:$REMOTE_PUBLIC/.htaccess"

log "ضبط v2/index.php ليشاور على backend"
remote "cat > '$REMOTE_PUBLIC/v2/index.php'" <<PHP
<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

// backend مجلد شقيق لـ public_html
\$base = '$REMOTE_BACKEND';

if (file_exists(\$maintenance = \$base.'/storage/framework/maintenance.php')) {
    require \$maintenance;
}

require \$base.'/vendor/autoload.php';

/** @var Application \$app */
\$app = require_once \$base.'/bootstrap/app.php';

\$app->handleRequest(Request::capture());
PHP

log "ربط مجلد الصور storage"
remote "ln -sfn '$REMOTE_BACKEND/storage/app/public' '$REMOTE_PUBLIC/v2/storage'"

# ── 9) الصلاحيات و الكاش ───────────────────────────────────
log "الصلاحيات + كاش الإنتاج"
remote "cd '$REMOTE_BACKEND' && chmod -R u+rwX storage bootstrap/cache \
  && '$REMOTE_PHP' artisan optimize:clear \
  && '$REMOTE_PHP' artisan config:cache \
  && '$REMOTE_PHP' artisan view:cache"

# ── 10) أول أدمن ───────────────────────────────────────────
if [[ -n "${ADMIN_EMAIL:-}" && -n "${ADMIN_PASSWORD:-}" ]]; then
  log "إنشاء أول أدمن عبر /v2/api/setup"
  payload="$(jq -n --arg n "${ADMIN_NAME:-Admin}" --arg e "$ADMIN_EMAIL" --arg p "$ADMIN_PASSWORD" \
    '{name:$n,email:$e,password:$p,password_confirmation:$p}')"
  code="$(curl -sS -o /tmp/higama-setup.json -w '%{http_code}' -X POST "$BASE_URL/v2/api/setup" \
    -H 'Content-Type: application/json' -H 'Accept: application/json' -d "$payload" || true)"
  if [[ "$code" == "201" ]]; then
    log "تم إنشاء الأدمن: $ADMIN_EMAIL"
  elif [[ "$code" == "409" ]]; then
    warn "فيه أدمن بالفعل على الموقع ($code) — تم تخطي إنشاء الأدمن."
  else
    warn "تعذّر إنشاء الأدمن تلقائياً (HTTP $code). الرد:"
    cat /tmp/higama-setup.json 2>/dev/null | head -c 500; echo
    warn "جرّب بعد تفعيل SSL: curl -X POST $BASE_URL/v2/api/setup ..."
  fi
fi

# ── 11) فحص سريع ───────────────────────────────────────────
log "فحص سريع"
printf '   GET /            -> '; curl -s -o /dev/null -w '%{http_code}\n' "$BASE_URL/" || true
printf '   GET /v2/api/center-> '; curl -s -o /dev/null -w '%{http_code}\n' "$BASE_URL/v2/api/center" || true

cat <<DONE

\033[1;32mتم النشر.\033[0m
   الموقع : $BASE_URL
   الأدمن : $BASE_URL/admin
   API    : $BASE_URL/v2/api

لو ظهرت 500: راجع $REMOTE_BACKEND/storage/logs/laravel.log
لو الواجهة فاضية: تأكد من $REMOTE_PUBLIC/index.html و assets/ و .htaccess
DONE
