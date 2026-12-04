# النشر على Hostinger (Shared Hosting + SSH)

المشروع بيتنشر على شكل:

```
/home/uXXXX/domains/DOMAIN/
├── backend/                 ← Laravel (خارج الويب روت)
└── public_html/             ← ويب روت الدومين
    ├── index.html           ← واجهة React المبنية
    ├── assets/  fa/  images/
    ├── .htaccess            ← SPA fallback + تمرير /v2
    └── v2/                  ← backend/public (API على /v2/api)
```

- الواجهة بتكلّم الـ API على نفس الدومين: `/v2/api` (مفيش CORS ولا دومين تاني).
- Laravel بيفضل خارج `public_html` عشان `.env` و`storage` مش متاحين للعامة.
- رفع الصور بيتم في `backend/storage/app/public` وظاهر على `/v2/storage/...`.

## المتطلبات

- PHP 8.2+ (يفضّل 8.3 أو 8.4) — من hPanel > **PHP Configuration**.
- MySQL database + user من hPanel > **Databases**.
- SSH access (hPanel > **Advanced > SSH Access**) ومفتاح SSH متضاف.
- Node مش مطلوب على السيرفر — الواجهة بتتبني على جهازك.

## النشر بسرعة (سكربت واحد)

```bash
cd deploy/hostinger
cp deploy.env.example deploy.env
# عدّل: SSH_HOST, SSH_PORT, SSH_USER, DOMAIN, DB_*, ADMIN_*
./deploy.sh          # أو ./deploy.sh -y
```

السكربت بيعمل:

1. `npm run build` للواجهة.
2. رفع `backend` مع الحفاظ على `.env` و`storage` والصور وقاعدة البيانات.
3. إنشاء `.env` إنتاجي + `php artisan key:generate`.
4. `composer install --no-dev` (أو رفع `vendor` لو `UPLOAD_VENDOR=1`).
5. `php artisan migrate --force` (+ `--seed` لو `SEED_DEMO=1`).
6. رفع الواجهة لـ `public_html` و`backend/public` لـ `public_html/v2` وضبط `index.php`.
7. ربط `/v2/storage` بمجلد الصور + الصلاحيات + `config:cache`.
8. إنشاء أول أدمن تلقائياً عبر `/v2/api/setup` (لو `ADMIN_*` متظبطة).
9. فحص سريع للموقع والـ API.

## خطوات hPanel قبل أول نشر

### 1) الدومين / السب-دومين

- **Websites → Add Website / Subdomain** واختار الدومين المطلوب.
- Hostinger هيعمل مجلد `public_html` (غالباً `~/domains/DOMAIN/public_html`).
- في `deploy.env` اكتب `DOMAIN` بدون `https://`.

### 2) PHP

- **Advanced → PHP Configuration**: اختار **8.3** أو **8.4** (أو 8.5 لو متاح).
- تأكد إن الإضافات دي مفعّلة: `pdo_mysql`, `mbstring`, `openssl`, `fileinfo`, `zip`.
- لو `php -v` في SSH طلع إصدار قديم، السكربت بيلاقي PHP الحديث تلقائياً في
  `/opt/alt/php83/usr/bin/php` أو `php84`/`php85`. أو ظبط `PHP_BIN` في `deploy.env`.

### 3) قاعدة البيانات

- **Databases → MySQL Databases** → أنشئ DB + مستخدم وأضف المستخدم بكامل الصلاحيات.
- القيم بتطلع بالشكل: `uXXXXXXX_dbname` / `uXXXXXXX_dbuser`.
- حطها في `deploy.env`.

> SQLite شغّال كمان (`DB_CONNECTION=sqlite`) ومناسب للمراكز الصغيرة،
> لكن MySQL أفضل للإنتاج والنسخ الاحتياطي.

### 4) SSH

- **Advanced → SSH Access**: فعّل SSH، هتلاقي `host`, `port` (غالباً `65002`), `username`.
- **SSH Keys → Add Key**: الصق المفتاح العام:
  ```bash
  cat ~/.ssh/higama_hostinger_key.pub
  ```
- تأكد إن الاتصال شغّال:
  ```bash
  ssh -i ~/.ssh/higama_hostinger_key -p 65002 uXXXXXXX@srvXXXX.hstgr.io
  ```

### 5) SSL

- بعد ما الموقع يفتح على `http`، من **Security → SSL** فعّل شهادة مجانية
  (Let's Encrypt) ثم **Force HTTPS**.
- أول نشر ممكن يكون `SCHEME=http` في `deploy.env`، وبعد تفعيل الشهادة غيّرها
  لـ `https` وأعد تشغيل السكربت (هيحدّث `.env` و`APP_URL`).

## أول أدمن

- لو `ADMIN_EMAIL` و`ADMIN_PASSWORD` في `deploy.env`، السكربت بيعمل الأدمن أوتوماتيك.
- أو يدوياً بعد النشر:

```bash
curl -X POST https://DOMAIN/v2/api/setup \
  -H 'Content-Type: application/json' -H 'Accept: application/json' \
  -d '{"name":"مدير المركز","email":"admin@example.com","password":"StrongPass123","password_confirmation":"StrongPass123"}'
```

بعدها ادخل من `https://DOMAIN/admin` وغيّر الباسورد.

> `DatabaseSeeder` (بيانات تجريبية: خدمات وأدمن `admin@elsharawy.sa` / `Admin@1234`)
> بيتشغّل فقط لو `SEED_DEMO=1`. متستخدمهوش على الإنتاج.

## إعدادات مهمة بعد النشر

| الحاجة | المكان |
|---|---|
| اسم المركز، الصور، واتساب، العنوان | لوحة الإدارة → بيانات المركز |
| البريد (استعادة كلمة السر) | `.env`: `MAIL_MAILER=smtp` + بيانات SMTP، بعدها `php artisan config:cache` |
| تسجيل الدخول بجوجل | `.env`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URL` |
| الدفع | فودافون كاش يدوي: رقم المحفظة وطريقة المبلغ من إعدادات المركز في لوحة الإدارة |
| الأسعار والخدمات والمواعيد | لوحة الإدارة |

## تحديث الموقع لاحقاً

```bash
cd deploy/hostinger
./deploy.sh -y --skip-build   # أو من غير --skip-build لو الواجهة اتغيرت
```

السكربت محافظ على `.env`، `storage/app/public` (صور العملاء)، و`database/*.sqlite`
ولو الموقع MySQL فالبيانات في MySQL مش في الملفات.

## بديل بدون SSH (File Manager / ZIP)

```bash
cd deploy/hostinger
./package.sh --with-vendor
```

هينتج `hostinger-deploy.zip` فيه `backend/` + `public_html/` جاهزين.
ارفعه من **File Manager** في المجلد الأب لـ `public_html` (مش جوّه `public_html`)،
فك الضغط، وبعدها لازم تشغّل migrations من SSH أو من Terminal في hPanel:

```bash
cd ~/domains/DOMAIN/backend
php artisan key:generate --force
php artisan migrate --force
php artisan config:cache
```

## استكشاف الأخطاء

| المشكلة | الحل |
|---|---|
| 500 على الموقع | `tail -n 50 ~/domains/DOMAIN/backend/storage/logs/laravel.log` |
| صفحة بيضاء | تأكد من `public_html/index.html` و`public_html/assets/` و`.htaccess` |
| 404 على `/v2/api/...` | تأكد إن `public_html/v2/index.php` موجود و`mod_rewrite` شغّال |
| “المركز غير موجود” | `GET /v2/api/center` لازم يرجع 200 (بيعمل مركز افتراضي تلقائياً) |
| تغييرات `.env` مش ظاهرة | `cd backend && php artisan config:clear && php artisan config:cache` |
| الصور المرفوعة 404 | تأكد من symlink: `ls -l public_html/v2/storage` → `backend/storage/app/public` |
| `composer: command not found` | `UPLOAD_VENDOR=1 ./deploy.sh` (هيرفع vendor من جهازك) |
| `rsync: command not found` على السيرفر | استخدم `./package.sh` (ZIP) بدل السكربت |

## ملاحظات أمان

- `APP_DEBUG=false` و`.env` بصلاحية `600` (السكربت بيعملهم).
- لا ترفع `.env` ولا `database/*.sqlite` ولا `storage/app/public` على git.
- غيّر باسورد الأدمن الافتراضي فوراً، وفعّل Force HTTPS.


> لو `db:seed` اتشغّل على سيرفر عليه `config:cache`، لازم `php artisan config:clear` الأول.
