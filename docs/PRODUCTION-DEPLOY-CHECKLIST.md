# Production deploy checklist (Elsharawy Recovery)

Written, not executed. Nothing here has been run against production. Staging (alwaysdata) is the only place these changes were tested.
Do the steps in order. Take a database backup first (step 0).

## 0. Before anything
- [ ] Back up the production database and `backend/storage/app` (uploaded images and private proofs).
- [ ] Note the current production commit so you can go back to it.
- [ ] Do this at a quiet hour. There are live customers and live bookings.

## 1. Code and build
- [ ] Deploy `main` (latest includes: manual Vodafone Cash flow, gateway removed, proof upload, admin "attach proof for customer", hero uploader fix, centre-named emails, friendly errors).
- [ ] Build the frontend with `VITE_API_URL=/v2/api` (same-domain API path used by `deploy/hostinger`). A build without it points at the wrong API.
- [ ] `composer install --no-dev --optimize-autoloader` on the server.
- [ ] PHP 8.2+ with `pdo_mysql, mbstring, openssl, fileinfo, gd` (GD with WebP is needed only for the media branch, not yet merged).
- [ ] Never run the demo seeder on production (`SEED_DEMO=0`).
- [ ] `deploy/hostinger/deploy.env` in the repo holds placeholder values only. Fill your own copy outside git; never commit real passwords.

## 2. Environment (`backend/.env` on the server only)
- [ ] `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY` set, `APP_URL`, `FRONTEND_URL` = the real https origin (a wrong value blocks the browser app).
- [ ] Database `DB_*`.
- [ ] **Email is automatic from `.env` (no admin clicking).** The platform email card reads the server `.env` first and shows "مفعّل من إعدادات السيرفر (.env)" when it is set. A value saved on the screen still overrides it. Set these in `backend/.env` and run `php artisan config:clear` (or `config:cache`):
  - `MAIL_MAILER=smtp`
  - `MAIL_HOST=smtp.gmail.com`, `MAIL_PORT=587`, `MAIL_ENCRYPTION=tls`
  - `MAIL_USERNAME=<the project Gmail address>`
  - `MAIL_PASSWORD=<a Gmail app password, not the normal Gmail password>` (secret: only ever typed into the server `.env`, never in git or chat)
  - `MAIL_FROM_ADDRESS=<same Gmail address>` and `MAIL_FROM_NAME=Elsharawy Recovery` (Gmail rewrites a different From address to the login address)
  - Check: log in as super admin, Platform, Email: the card must say "مفعّل من إعدادات السيرفر (.env)", then send the test message to a real inbox.
  - Until `MAIL_MAILER=smtp` and a real host are set, emails only go to the log, and the card says not configured. Booking emails go to registered users only; guests get none by design.
- [ ] `FILESYSTEM_DISK` stays `local` (proofs are on the private disk).
- [ ] `php artisan storage:link`, and `storage/` and `bootstrap/cache/` writable.

## 3. Migrations
- [ ] Run `php artisan migrate:status` first and read what is pending. Production's current state was not checked by me.
- [ ] Then `php artisan migrate --force`. The latest ones are:
  - `2026_12_04_000001_booking_confirm_reminder`
  - `2026_12_04_000002_center_vodafone_cash` (adds the Vodafone settings columns)
  - `2026_12_04_000003_booking_payment_proof` (adds `proof_path`, `proof_uploaded_at`)
- [ ] Old payment columns and `center_payment_settings` stay in place, unused. No data is dropped.

## 4. Kashier keys (separate, optional)
- File: `backend/database/pending/2026_12_04_000004_wipe_kashier_keys.php`. It sits outside `migrations/`, so `migrate` does not run it.
- It blanks the stored Kashier `api_key` and `secret_key`. This cannot be undone.
- To run it: copy it into `backend/database/migrations/`, then `php artisan migrate --force`.
- Only do this after you confirm the keys are not needed anywhere else (and that you have rotated them on the Kashier side if they were ever live).

## 5. Admin settings Ahmed must fill (Admin, centre data)
- [ ] Vodafone Cash number (the real wallet number is entered here and only here; it is not in code).
- [ ] Payment mode (fixed or percent) and the deposit amount (staging uses fixed, 100 EGP).
- [ ] Centre name, logo, WhatsApp number, working hours, services and prices, specialists.
- [ ] Booking notification emails and the mobile push toggle if wanted.

## 6. Hero (team photo) fix
- The old hero on production may be a JPG with a baked checkerboard (a content file, not code).
- [ ] After deploy, upload a real transparent PNG or WebP as the hero (Admin, home page, first section). The uploader now keeps PNG/WebP and does not flatten them.
- A clean WebP exists in the repo: `frontend/public/assets/team-photo.webp`.

## 7. Smoke test after deploy
- [ ] Home page, dark and light, at 390px and desktop: hero has no checkerboard.
- [ ] Book as a guest: the Done page shows the Vodafone card with the right number and amount, upload works.
- [ ] Book as a registered customer: upload works, status shows "under review".
- [ ] Log in as admin: open the booking, see the proof image, confirm it. Also test "attach proof for customer" on a booking taken on a client's behalf.
- [ ] Cancel the test bookings afterwards.

## 8. Rollback
- Restore the previous code and the database backup from step 0. New migrations only add columns, so the previous code still runs with them in place.

## Not included / not done
- Media system (validation, WebP conversion, thumbnails) is NOT in `main`. It is on a separate branch and is not ready to ship.
- Background removal on user photos: not built, waiting for Ahmed's decision.
- Production state (current migrations, .env, hero file) was never inspected by me.
