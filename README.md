# Elsharawy Recovery (higama_sys)

Booking platform for cupping (حجامة), massage and sports-recovery centers. Arabic-first (RTL), mobile-first, one platform for many centers.

- **Customers** pick a service, a day and a time, and book (as a guest with name + phone, or with an account). Pay at the center is the default.
- **Center admins** manage bookings, services, working hours, specialists, staff, gallery, "before and after" works, instructions and payment settings.
- **Specialists (doctors)** see their own bookings and set their own working hours.
- **Super admin** manages centers on the platform page and picks each center's theme (8 presets, each with day and night mode).

## Screenshots

All images are generated from the real app on demo data, light and dark, phone and desktop, and they refresh automatically (how it works is at the bottom of this page).

**Gallery with every page:** https://github.com/DEV-Squad-Solutions/higama_sys/tree/screenshots

<p>
  <img src="https://raw.githubusercontent.com/DEV-Squad-Solutions/higama_sys/screenshots/home-mobile-light.png" width="190">
  <img src="https://raw.githubusercontent.com/DEV-Squad-Solutions/higama_sys/screenshots/home-mobile-dark.png" width="190">
  <img src="https://raw.githubusercontent.com/DEV-Squad-Solutions/higama_sys/screenshots/services-mobile-light.png" width="190">
  <img src="https://raw.githubusercontent.com/DEV-Squad-Solutions/higama_sys/screenshots/admin-bookings-mobile-dark.png" width="190">
</p>
<p>
  <img src="https://raw.githubusercontent.com/DEV-Squad-Solutions/higama_sys/screenshots/admin-bookings-desktop-light.png" width="400">
  <img src="https://raw.githubusercontent.com/DEV-Squad-Solutions/higama_sys/screenshots/platform-desktop-dark.png" width="400">
</p>

## Stack

| Part | Tech |
| --- | --- |
| API | Laravel 12, PHP 8.2+, Sanctum tokens |
| Database | SQLite (default, works on any host) or MySQL/MariaDB |
| Web app | React + TypeScript + Vite + Tailwind, Font Awesome (bundled locally), Arabic RTL |
| Payments | No online gateway. Customers pay by Vodafone Cash and upload a screenshot; the admin confirms the booking. The number and amount mode are admin settings |
| Email | `log` driver by default. Real SMTP is a setting, **not tested with a real provider yet** |

No Redis and no queue worker are needed. Rate limiting uses the normal cache.

## Repository layout

```
backend/    Laravel API (routes/api.php, app/, database/migrations, tests/)
frontend/   React app (src/app: pages, layout, lib, styles)
scripts/    capture-screenshots.mjs (screenshot generator)
.github/    CI workflow that refreshes the screenshots
```

## Run it locally

Needs PHP 8.2+ with `pdo_sqlite`, Composer, Node 20+.

```bash
# 1. API
cd backend
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite          # DB_CONNECTION=sqlite is the default
php artisan migrate
php artisan serve                       # http://127.0.0.1:8000

# 2. Web app (second terminal)
cd frontend
npm ci
VITE_API_URL=http://127.0.0.1:8000/api npm run dev     # http://localhost:5173
```

The first visit to `/c/<center-slug>` on a fresh database goes through the setup screen (creates the first center and its admin). Tests:

```bash
cd backend && php artisan test          # ~140 tests
cd frontend && npx tsc --noEmit
```

Optional demo data (fake services, people and a super admin, **never on production**):

```bash
cd backend
STAGING_ADMIN_PASSWORD=... STAGING_SPECIALIST_PASSWORD=... STAGING_CUSTOMER_PASSWORD=... STAGING_SUPER_PASSWORD=... \
  php artisan db:seed --class=StagingSeeder
```

## Deploy

Two deployable pieces: the API (PHP) and the web app (static files). Passwords and keys live only in `backend/.env` on the server. **Never commit `.env`, `vendor/` or `node_modules/`.**

### 1. API (any PHP 8.2+ host: Hostinger, alwaysdata, a VPS)

1. Upload the `backend/` folder (without `vendor/`, `.env`, `node_modules/`). On the server run `composer install --no-dev --optimize-autoloader`.
2. Create `backend/.env` from `.env.example` and set:
   - `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY` (run `php artisan key:generate`)
   - `APP_URL` = the API's https URL, `FRONTEND_URL` = the web app's https origin (used for CORS and reset links; a wrong value blocks the browser app)
   - Database: SQLite (`touch database/database.sqlite`) or `DB_CONNECTION=mysql` with `DB_HOST/DB_DATABASE/DB_USERNAME/DB_PASSWORD`
   - `MAIL_*` for real emails (until set, emails are only written to the log)
3. Point the web root at `backend/public` (keep `.env` outside the public folder). Serve over HTTPS.
4. `php artisan migrate --force`, then `php artisan storage:link`, and make `storage/` and `bootstrap/cache/` writable.
5. Production checklist: [`backend/SECURITY.md`](backend/SECURITY.md).

### 2. Web app (static files)

```bash
cd frontend
npm ci
VITE_API_URL=https://YOUR-API-DOMAIN/api npm run build      # output: frontend/dist
```

Upload the contents of `frontend/dist` to the web root and make unknown paths fall back to `index.html` (single-page app). Apache example:

```apache
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.html [L]
```

If the API sits under a path on the same domain (for example `/v2/api`), build with `VITE_API_URL=/v2/api`.

### Update an existing deployment

`git pull`, then `composer install --no-dev`, `php artisan migrate --force`, `php artisan route:clear && php artisan cache:clear`, rebuild the web app and upload `dist`. **Do not re-run the demo seeder on a live database** (it resets demo passwords).

### Docker Compose

A Compose setup (MySQL, php-fpm, nginx) exists on the `feat/docker-compose` branch and is not merged into `main` yet.

## Themes and night mode

The super admin picks each center's theme on the **Platform** page (8 presets). Center admins cannot change colors (the API ignores it). Every theme has day and night mode; each visitor can switch with the moon/sun button, remembered per device. Default follows the phone's setting.

## Screenshots

`docs/screenshots` is generated, not edited by hand.

- Script: [`scripts/capture-screenshots.mjs`](scripts/capture-screenshots.mjs). It serves the built web app, talks to a demo API and takes light/dark shots of every main page at phone (390px) and desktop (1280px) widths.
- CI: [`.github/workflows/screenshots.yml`](.github/workflows/screenshots.yml) runs on every push to `main` that touches `backend/`, `frontend/` or `scripts/`, rebuilds the demo, regenerates all images and force-publishes them to the **`screenshots` branch** (one commit, so the main history never grows with images). You can also run it by hand from the Actions tab.
- Run it locally: build the frontend (`npm run build` with `VITE_API_URL=/v2/api`), start the API with demo data on `127.0.0.1:8000`, then `node scripts/capture-screenshots.mjs` (needs `puppeteer` or `puppeteer-core` plus Chrome; set `CHROME_PATH` if needed). Output goes to `docs/screenshots/` (git-ignored).

## Status and known limits

- Real SMTP email and Google login keys have not been exercised yet.
- Tested on SQLite and MariaDB 11.4. Not tested on Postgres.
- The screenshots use demo data (no real customers).
