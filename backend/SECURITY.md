# Backend security notes

## Production .env checklist
- APP_ENV=production, APP_DEBUG=false (never true in production), APP_KEY generated (`php artisan key:generate`).
- APP_URL and FRONTEND_URL must be the real https:// origins. CORS only allows FRONTEND_URL (plus CORS_ALLOWED_ORIGINS if set). A wrong value blocks the browser app.
- Serve only over HTTPS (Hostinger: enable forced HTTPS). Security headers are sent by `SecurityHeaders` middleware; HSTS only takes effect over HTTPS.
- Real MAIL_* settings (password reset email) and GOOGLE_* keys (Google login).
- Point the web root to `backend/public`; keep `.env` outside the public folder.
- No Redis or queue needed: rate limiting uses the default cache driver (file/database works).
- Sanctum tokens expire after 30 days (config/sanctum.php).

## Rules the API enforces (covered by tests/Feature/Api)
- Every non-public route needs a token (401 JSON); admin routes return 403 to customers before any id lookup.
- Responses are projections: users never return google_id, email_verified_at; booking embeds only id,name,phone,email,age,weight; consultations use a field whitelist.
- Role, google_id, last_login_at are never mass-assignable.
- Rate limit 120 requests/min per user or IP, plus stricter limits on login/register/reset.
- Password change via PUT /me requires `current_password`.
- Uploads: png/jpg/webp, max 2 MB. CSV exports neutralise formulas.

## Not verified by automated tests
Email delivery, real Google OAuth, MySQL-specific behaviour (tests run on SQLite), Hostinger runtime config.
