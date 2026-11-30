# نموذج تجربة الاستخدام (UX Prototype) - الشراوي ريكفري

## كيف تفتحه
افتح الملف `design/ux-prototype/index.html` في أي متصفح (دبل كليك). مفيش build ولا سيرفر ولا تنصيب.
على الموبايل: افتح نفس الملف أو شغّل `npx serve design/ux-prototype` وافتح الرابط من التليفون.

## إيه اللي جواه
رحلة العميل كاملة: الرئيسية، الخدمات، تفاصيل الخدمة، الحجز (٣ خطوات)، التأكيد، حجوزاتي.
زر الإعدادات الصغير (أسفل الشاشة) بيعرض الحالات: تحميل، فارغ، خطأ، وتعارض الموعد عند التأكيد.
تقدر كمان تضيف `?state=loading|empty|error` في آخر الرابط داخل الصفحة، مثال: `index.html#/services?state=error`.

## الشكل (Design tokens)
كل الألوان والخطوط والأبعاد في `css/tokens.css`. غيّر `data-skin` على وسم html إلى `wellness` أو `dark` أو `bold`
لتغيير الهوية بدون لمس باقي الملفات.

## ملاحظات
- الأسعار والأوصاف والمواعيد بيانات تمثيلية للنموذج فقط، ومفيش اتصال بالباك إند.
- الأيقونات Font Awesome محلية (مجلد fa) والخطوط بتتحمل من Google Fonts.

## Real data and admin clinic settings

Data comes from https://higamaplatform.com (services API `/v2/api/sessions`, logo `wLogo`, footer, contact, map pin, socials) and the repo's `AboutUs.tsx`. Admin route: `#/admin/info|contact|hours|location`. Edits live-update a preview and, once saved, drive header, footer, contact, map and about on the public pages. Not on the live site (left empty, admin fills): Arabic name, working hours, address text.
