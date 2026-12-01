#!/bin/bash
# Fake-data STAGING deploy for alwaysdata (SQLite). Not for the live site.
set -e
R=$HOME/er; W=$HOME/www
cd "$(dirname "$0")"
SRC=$(pwd)
rm -rf $R; mkdir -p $R; cp -r backend $R/backend
cd $R/backend
composer install --no-dev --optimize-autoloader --no-interaction 2>&1 | tail -3
mkdir -p database; touch database/stage.sqlite
rnd(){ head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 12; }
PA=$(rnd)Aa1; PS=$(rnd)Bb2; PC=$(rnd)Cc3
URL=https://$(whoami).alwaysdata.net
cat > .env <<ENV
APP_NAME="Elsharawy Staging"
APP_ENV=production
APP_DEBUG=false
APP_URL=$URL/v2
FRONTEND_URL=$URL
DB_CONNECTION=sqlite
DB_DATABASE=$R/backend/database/stage.sqlite
SESSION_DRIVER=file
CACHE_STORE=file
QUEUE_CONNECTION=sync
MAIL_MAILER=log
LOG_CHANNEL=single
KASHIER_DRIVER=stub
STAGING_ADMIN_PASSWORD=$PA
STAGING_SPECIALIST_PASSWORD=$PS
STAGING_CUSTOMER_PASSWORD=$PC
ENV
php artisan key:generate --force | tail -1
php artisan migrate --force 2>&1 | tail -2
php artisan db:seed --class=StagingSeeder --force 2>&1 | tail -2
php artisan storage:link 2>&1 | tail -1 || true
php artisan config:cache | tail -1; php artisan route:cache | tail -1
rm -rf $W; mkdir -p $W; cp -r $SRC/staging-web/. $W/
mkdir -p $W/v2; cp -r $R/backend/public/. $W/v2/
sed -i "s#__DIR__.'/../#'$R/backend/#g" $W/v2/index.php
grep -n "backend" $W/v2/index.php | head
printf 'admin@staging.test  %s\ndoctor@staging.test %s\nclient@staging.test %s\n' "$PA" "$PS" "$PC" > $HOME/staging-logins.txt; chmod 600 $HOME/staging-logins.txt
echo DONE
