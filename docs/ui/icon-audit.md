# جرد أيقونات Font Awesome

**التاريخ:** 2026-12-04 · **الطريقة:** استخرجت كل اسم أيقونة مستخدم في الكود (`<I n="…">` و`icon:` و`fa-…`)، وقرأت من `public/fa/css/all.min.css` الكود المخصص لكل اسم (`--fa`)، وقرأت جدول `cmap` من `public/fa/webfonts/fa-solid-900.woff2` و`fa-brands-400.woff2` بـ fontTools.

**النتيجة:** 67 أيقونة مستخدمة، **كلها موجودة في الخط** — صفر أيقونة بدون glyph. مفيش أيقونة بترجع لخط بديل.

## إزاي تعيد الفحص

```bash
cd frontend && python3 tools/icon-audit.py
```

## ملاحظة مهمة عن الحجم (سبب لبس حصل)

`fa-sun` بيرسم شمس صح (دايرة بنور حولها). لكن على مقاس 15px في كارت إحصاء، الأشعة بتقرأ كأسنان ترس، فالكارت بان كأنه أيقونة إعدادات. مش عيب خط — عيب مقاس/اختيار. الكارت ده («حجوزات النهارده») بقى `calendar-day`.

قاعدة عملية: أي أيقونة بتتفرّق عن غيرها بالتفاصيل الصغيرة (شمس/ترس، ساعة/ساعة رملية) مش تنفع تحت 20px.

## الأيقونات المستخدمة

- `fa-arrow-left`
- `fa-arrow-right`
- `fa-arrow-up-right-from-square`
- `fa-award`
- `fa-bars`
- `fa-bell`
- `fa-bell-slash`
- `fa-briefcase`
- `fa-calendar`
- `fa-calendar-check`
- `fa-calendar-day`
- `fa-calendar-days`
- `fa-calendar-plus`
- `fa-calendar-xmark`
- `fa-camera`
- `fa-check`
- `fa-chevron-down`
- `fa-chevron-left`
- `fa-circle-check`
- `fa-circle-exclamation`
- `fa-circle-half-stroke`
- `fa-circle-xmark`
- `fa-clipboard-list`
- `fa-clock`
- `fa-comments`
- `fa-credit-card`
- `fa-envelope`
- `fa-envelope-circle-check`
- `fa-eye`
- `fa-filter`
- `fa-flask`
- `fa-gauge-high`
- `fa-hand-holding-heart`
- `fa-heart`
- `fa-hourglass-half`
- `fa-house`
- `fa-image`
- `fa-key`
- `fa-link`
- `fa-list`
- `fa-location-dot`
- `fa-lock`
- `fa-magnifying-glass`
- `fa-map-location-dot`
- `fa-notes-medical`
- `fa-palette`
- `fa-paper-plane`
- `fa-pen`
- `fa-phone`
- `fa-plus`
- `fa-right-from-bracket`
- `fa-right-to-bracket`
- `fa-shield-heart`
- `fa-spa`
- `fa-star`
- `fa-store`
- `fa-tag`
- `fa-trash`
- `fa-triangle-exclamation`
- `fa-user`
- `fa-user-doctor`
- `fa-user-pen`
- `fa-user-plus`
- `fa-user-shield`
- `fa-video`
- `fa-whatsapp`
- `fa-xmark`
