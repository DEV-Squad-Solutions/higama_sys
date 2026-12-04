#!/bin/sh
# Staging deploy: run on the host from ~/src after fetching this branch.
set -e
cd ~
cp -r src/staging-web/. www/
cp -r src/backend/app/. er/backend/app/
cp src/backend/routes/api.php er/backend/routes/api.php
cp src/backend/bootstrap/app.php er/backend/bootstrap/app.php
cp src/backend/config/media.php er/backend/config/media.php
cp src/backend/config/app.php er/backend/config/app.php
cp -r src/backend/database/migrations/. er/backend/database/migrations/
cp src/backend/database/seeders/*.php er/backend/database/seeders/
cd er/backend
php artisan config:clear
php artisan route:clear
php artisan migrate --force
php artisan db:seed --class=TestimonialsSeeder --force
