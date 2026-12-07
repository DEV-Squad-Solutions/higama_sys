#!/bin/sh
# Staging deploy: run on the host from ~/src after fetching this branch.
set -e
cd ~
cp -r src/staging-web/. www/
cp -r src/backend/app/. er/backend/app/
cp src/backend/routes/api.php er/backend/routes/api.php
cp src/backend/bootstrap/app.php er/backend/bootstrap/app.php
cp -r src/backend/config/. er/backend/config/
cp -r src/backend/resources/views/. er/backend/resources/views/
if [ -d src/backend/lang ]; then cp -r src/backend/lang/. er/backend/lang/; fi
cp -r src/backend/database/migrations/. er/backend/database/migrations/
cp src/backend/database/seeders/*.php er/backend/database/seeders/
cd er/backend
php artisan config:clear
php artisan route:clear
php artisan view:clear
php artisan migrate --force
php artisan db:seed --class=TestimonialsSeeder --force
