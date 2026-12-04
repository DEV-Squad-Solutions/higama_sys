# طبقة التصميم (Design tokens)

كل الشكل البصري بيتحدد من `tokens.css`. الملفات التانية (`app.css`, `bars.css`, `motion.css`) بتستخدم الأسماء دي ومفيهاش ألوان أو مقاسات مكتوبة بالبكسل في الكود الجديد.

## 1) الألوان والهوية

`tokens.css` أول بلوك (`:root, [data-skin="wellness"]`) هو الهوية المعتمدة من لوجو المركز: `--navy` `--primary` `--green` `--lime` `--cta` + `--bg` `--surface` `--surface-2` `--line` `--text` `--text-muted` + حالات `--ok` `--warn` `--danger` (+ نسخ `-soft`) + `--focus`.

الوضع الليلي (dark) بيتولد وقت التشغيل من لون المركز في `src/app/lib/brand.ts` (بيحسب المتغيرات نفسها على `:root` ويحط `data-mode="dark"`)، فمفيش لوحة ألوان تانية مكتوبة بالإيد.

## 2) المسافات — شبكة 4px

| الاسم | القيمة |
| --- | --- |
| `--s1` | 4px |
| `--s2` | 8px |
| `--s3` | 12px |
| `--s4` | 16px |
| `--s5` | 24px |
| `--s6` | 32px |
| `--s7` | 48px |
| `--s8` | 64px |

إيقاع أقسام الصفحة: `--sp` و`--sp5` (قيم clamp). ممنوع `margin`/`padding`/`gap` بأرقام بكسل في الكود الجديد: استخدم `var(--sN)`.

## 3) الخطوط

`--fs-xs` 12 / `--fs-sm` 14 / `--fs-md` 15 / `--fs-base` 16 / `--fs-lg` 18 / `--fs-xl` 22 بكسل.
ارتفاعات السطر: `--lh-tight` 1.3 / `--lh-normal` 1.6 / `--lh-relaxed` 1.8.
العائلات: `--font-body` (Tajawal) و`--font-display` (Cairo) و`--fw-display`.
العناوين h1/h2/h3 بتستخدم clamp مكتوب مرة واحدة في `app.css` (طبقة polish).

## 4) الحركة

| الاسم | القيمة | الاستخدام |
| --- | --- | --- |
| `--dur-1` | 0.16s | تفاعلات صغيرة: hover، ضغط زرار |
| `--dur-2` | 0.22s | الانتقال الافتراضي (`--t`) |
| `--dur-3` | 0.32s | انتقالات المكوّنات والمودالات (`--mo-med`) |
| `--dur-4` | 0.55s | حركات الظهور عند التمرير (`--mo-slow`) |

المنحنيات: `--ease` و`--ease-out` (نفس منحنى البارات `--bar-ease`)، و`--bar-spring` للنابض في البارات.
`prefers-reduced-motion` متغطي في `app.css` و`motion.css`.

## 5) ترتيب الطبقات (z-index)

مصدر واحد: `--z-raised` 2، `--z-sticky` 20، `--z-header` 30، `--z-tabbar` 35، `--z-bar` 40، `--z-float` 70، `--z-modal` 90، `--z-toast` 100، `--z-skip` 110.

## 6) الشكل والظل

`--r-xs` 8، `--r-sm` 12، `--r-md` 18، `--r-lg` 28، `--r-xl` clamp، `--r-pill` 999.
`--shadow-sm`، `--shadow`، `--shadow-md`، `--card-line`، `--overlay`، `--tap` 48px (أصغر مساحة لمس).

## 7) أسماء قديمة (توافق)

`--t` = `--dur-2`، `--mo-fast` = `--dur-1`، `--mo-med` = `--dur-3`، `--mo-slow` = `--dur-4`، `--bar-ease` = `--ease-out`.
الطبقات القديمة في `app.css` بتستخدم الأسماء دي، فمفيش أي تغيير بصري عند توحيد المصدر.

## 8) اللي لسه جاي

1. حذف الأنظمة المتوازية القديمة (بلوكات `:root` المتناثرة) لما تتأكد إنها مش مستخدمة.
2. تقليل `!important` (34 في `app.css`) باستخدام selectors أدق.
3. توحيد breakpoints على مقياس واحد (حاليًا 759/767/768/820/1024/1100 مختلطة).
4. توحيد لوحة الأدمن (`--adx-*`) على التوكنات العامة بدل الألوان المكتوبة يدوي.
5. تحويل قيم الظل والحدود المتبقية بالبكسل إلى توكنات.

## 9) نقاط الانكسار (breakpoints)

المقياس المعتمد: **480 / 768 / 1024 / 1280** (و`1600` لسطح المكتب الواسع)، والقواعد بتتكتب كـ `max-width: (N-1)px` مع `min-width: Npx` عشان مايحصلش تداخل.

اللي اتوحّد في الشريحة دي: 759→767، 760→768، 820→767، 821→768، 1099→1279، 1100→1280.
النتيجة: أي شاشة 1100–1279 بتاخد تخطيط أقل من 1280 (سطر واحد للأدمن، كروت الخدمات عمودين) بدل تخطيط سطح المكتب الكامل.

نقاط لسه متميزة (مش مكررة) ومحتاجة قرار في شريحة جاية: 360 (موبايل ضيق جدًا)، 560/600/640/700 (شبكات محتوى)، 860/900 (تابلت)، 1180، 1400/1500/1600 (شاشات واسعة).

### أودِت النقاط المتبقية (شريحة 3)

الطريقة: قارنت التوقيع البنيوي (display / flex-direction / wrap / visibility / text-align / grid) للصفحة عند `W-1` و`W+1` لكل نقطة على الصفحات المستقرة (الرئيسية، الخدمات، حجوزات الأدمن)، وكتبت لكل نقطة القاعدة اللي بتشتغل عندها.

| العرض | اللي بيتغيّر عنده | ليه لازم يقف هنا |
| --- | --- | --- |
| 360 (max) | `.svc-foot` يلف، `.fcol` الأخير عرض كامل، `.zba` عمود واحد | أثبتت المقارنة تغيّر بنيوي (6 عناصر) — موبايل ضيق جدًا |
| 560 (min) | `.why-grid` و`.team-grid` عمودين، `.stats` 4 أعمدة، سكة المعرض | قرار محتوى: كثافة الكروت على تابلت صغير |
| 560 (max) | `.sva-act` عرض كامل | زرار الإجراء لوحده على الموبايل |
| 600 (min/max) | `.ggrid` عمودين (min)؛ `.soc-row` و`.myh-row` و`.flt-top` تتراص (max) | قرار محتوى + تراص الفلاتر |
| 640 (min/max) | `.wk-grid` و`.cgrid2` عمودين، `.tchoice` 3 أعمدة (min)؛ `.co-row` و`.pl-fields` و`.adx-*` موبايل (max) | قرار محتوى + لوحة الأدمن على الموبايل |
| 700 (min) | `.team-card` 240px + الباقي، `.atabs` ثابتة | كارت الفريق محتاج 240px للصورة |
| 860 (min) | التحوّل الكبير: الناف بار يظهر، التطبار يختفي، الهيرو عمودين، شل الأدمن جانبي | أثبتت المقارنة تغيّر بنيوي — أهم نقطة في المشروع |
| 860–1180 | `.hdr .logo b` يختفي (نص اللوجو) | أثبتت المقارنة تغيّر بنيوي عند 860 وعند 1180 |
| 900 (min) | `.gadm` عمودين | أثبتت المقارنة تغيّر بنيوي (5 عناصر) |
| 1180 (min) | `.adm-grid` عمودين + معاينة sticky | أثبتت المقارنة تغيّر بنيوي |
| 1400 (min) | `.adx-main` padding 36px | تجميلي فقط — أقرب مرشح للطوي لاحقًا |
| 1500 (min) | `.ggrid` 4 أعمدة، `.gadm` 3 أعمدة | قرار محتوى لشاشات واسعة |
| 1600 (min) | `.wrap` 1360px، `.grid.c2.sg` 4 أعمدة، هيرو 68px، `.adm-grid` 460px | قرار محتوى لسطح المكتب الواسع |

**النتيجة:** مفيش نقطة اتطوت في الشريحة دي — كل واحدة عندها قاعدة مختلفة فعلاً. المكرر الحقيقي (759/760/820/821/1099/1100) اتطوى في الشريحة 2. النقطة الوحيدة اللي أقدر أطويها بعدين هي 1400 لأنها padding تجميلي.

### !important — الجرد الكامل (2026-12-04)

**الطريقة:** على الصفحة الحيّة، القاعدة الواحدة تتشال منها `!important` لوحدها، وبعدها بصمة مواضع لكل عناصر الصفحة (x, y, width, height) بتتقارن بالبصمة الأساسية. القاعدة اللي مفيش عنصر واحد بيتحرك فيها = `!important` مكرر. اتقاس على 390 و900 و1280 على المسارات: الرئيسية، الخدمات، من نحن، حجوزات الأدمن (+ اتصل بنا وحالات `nav-open`/`nav-pin`).

**النتيجة:** اتشال 39 declaration من 30 قاعدة. الفاضل 9 قواعد / 22 declaration، كل واحدة ليها سبب مقاس:

| القاعدة | السبب (مقاس) |
| --- | --- |
| `@media(prefers-reduced-motion:reduce){*{animation,transition}}` | إتاحة: بيشتغل بس لما المستخدم يطلب تقليل الحركة |
| `@media(prefers-reduced-motion:reduce){.ovl.sh-closing…}` | نفس السبب |
| `.skip:not(:focus){…}` | إتاحة: لينك التخطي مخفي إلا عند التركيز |
| `@media(max-width:1100px){.btn,.btn.sm,.btn.sec,.hdr nav a,.tabbar a,.logo{min-height:44px}}` | إزالته حرّكت 100–267 عنصر على 390 (أهداف اللمس) |
| `@media(max-width:899px){.tabbar a{min-height:52px}}` | 14 عنصر |
| `.hdr .logo{min-height:0}` | عنصر واحد |
| `.hdr .logo .lmark{width;height:40px}` | 4–6 عناصر |
| `@media(min-width:768px){.site-foot .fgrid{3 أعمدة}}` | 21 عنصر على 900 |
| `@media(min-width:1280px){.site-foot .fgrid{1.7fr 1fr 1fr 1.2fr}}` | 24 عنصر على 1280 |

**الدليل النهائي:** بصمة كاملة قبل/بعد النشر على 12 تركيبة (390/900/1280 × 4 مسارات، 95–361 عنصر لكل واحدة) — **مطابقة 100%**، يعني الإزالة مش حرّكت ولا عنصر واحد.

أي `!important` جديد لازم يدخل الجدول ده بسببه المقاس، وإلا يتشال.

## 10) سجل شرائح UI (لقطات)

- **2026-12-04 — أرقام الكروت والإحصاءات بالإنجليزي**: كروت إحصاءات الأدمن وعدّاد «نتيجة» في الهيدر بقوا `numL()` (أرقام لاتينية) بدل `num()` (أرقام عربية)، عشان الصفر العربي «٠» في حجم 24px كان بيقرأ كأنه رمز مش رقم. التواريخ والأسعار زي ما هي. اللقطة: `docs/ui/2026-12-04-admin-latin-digits.png`.
- **2026-12-04 — كارت العمل في سابقة الأعمال**: التصنيف بقى مكتوب صريح «التصنيف: حالة» بدل الكلمة المعلّقة اللي كانت بتقرأ كأنها حالة، والتاريخ اتنسّق «ديسمبر ٢٠٢٦» بدل ٢٠٢٦-١٢، واتضاف شيب «ظاهر / مخفي» (`.tag.mute` جديد على التوكِنز) بدل الاعتماد على الشفافية. اللقطة: `docs/ui/2026-12-04-admin-work-card.png`.
- **2026-12-04 — ألوان الأدمن المكتوبة بالإيد في الوضع الليلي**: قواعد الوضع الليلي في `.adx` (الحقول، السويتشات، السجمنت، تاجات الحالة، الزرار الثانوي، أيقونة كارت الإحصاء) بقت على التوكِنز بدل hex مكتوب (`--bg`, `--line`, `--primary`, `--accent-soft`, `--ok/--warn/--danger` + خلفياتهم الناعمة). الـ palette القديم المتكرر للـ tags اتشال، واتضاف حارس صغير `.adx .card .tag.*` عشان لون التاج ما يتغلبش بقاعدة `.card span`. المقاسات قبل/بعد متطابقة (الفرق كله في لون الخلفية والحدود بس، صفر إزاحة). اللقطات: `docs/ui/2026-12-04-admin-dark-tokens.png` (الحجوزات) و`docs/ui/2026-12-04-admin-dark-tokens-payments.png` (الدفع).
- **2026-12-04 — ألوان القائمة الجانبية في الأدمن**: `.adx-link` بقت على التوكِنز في الوضعين. الفاتح: نص التابط `#33424f` → `--text-muted`، خلفية أيقونة `#f1f5f5` → `--surface-2`، لون الأيقونة `#60707c` → `--text-muted`، hover `#f4f8f8` → `--surface-2`، حدود اللينك المفعّل `#d5e8ea` → `--line`، أيقونة المفعّل `#fff` → `--on-accent`. الدارك: خلفية الأيقونة `#1d2c31` → `--surface-2`، hover `#1b2a2f` → `--surface-2` والنص `#7fd6dc` → `--primary`، المفعّل النص `--primary` والحدود `#24545a` → `--line`. مقاسات قبل/بعد: التغيير كله في عمود القائمة (21,265 بكسل)، مفيش إزاحة. اللقطات: `docs/ui/2026-12-04-admin-sidebar-tokens-dark.png` و`...-light.png`.
- **2026-12-04 — أرقام لاتينية في كل لوحة الإدارة + جمع عربي سليم للعدادات**: سياسة واحدة للأدمن كله: أرقام لاتينية، وأسماء الشهور والأيام عربي. `lib/ui.tsx` بقى فيه `AR_LOCALE = "ar-EG-u-nu-latn"` و`dateL()` و`fmtDateL()` و`fmtTimeL()` و`moneyL()`، و`ymLabel` بقت عليه. صفحة الحجوزات بقت «السبت، 5 ديسمبر · 10:00 ص» بدل الأرقام العربية، والسعر والسن والوزن والتليفون والعدادات كلها لاتينية. وعداد النتائج بقى `arCount()` (1 نتيجة، 2 نتيجتان، 3–10 نتائج، 11+ نتيجة) — متقاس حيّ: 0 «0 نتيجة»، 3 و4 «نتائج». مسح لكل مسارات الأدمن (11 مسار) طلع صفر أرقام عربية في النص المعروض. استثناء واحد مقصود: «احجز في ٣ خطوات» سايبها لأنها اسم قسم في واجهة العميل بنفس رسمه هناك. اللقطة: `docs/ui/2026-12-04-admin-numerals.png`.
- **2026-12-04 — هامش الصفحة لسطر الفلاتر + أيقونة «حجوزات النهارده» + اختبار للجمع**: (1) `--wrap-pad` بقى مصدر واحد لهامش الصفحة (20 / 16 / 10 / 28 حسب المقاس) و`.filters` بتستخدمه في الـ margin السلبي، فالسطر بقى على الحد بالظبط: على 390 كان ‑4..394 (4 بكسل بره) وبقى 0..390، وعلى 1280 بقى 73..1193 زي الـ wrap بالظبط. (2) أيقونة كارت «حجوزات النهارده» كانت `fa-sun` بس الـ glyph بيطلع **ترس** في فونت الأيقونات اللي عندنا (اتأكد بصورة مكبّرة ومقارنة مع fa-gear) — اتغيّرت لـ `calendar-day` اللي بيطلع صح. (3) `arCount` انتقلت لـ `lib/plural.ts` واتضاف `tests/plural.test.ts` بـ `node --test` (من غير أي dependency جديدة، Node 22 بيشيل الأنواع لوحده) — الاختبار كشف باج حقيقي: الشرط كان على `n % 10` فـ10 و20 و110 كانت بتطلع «نتيجة» بدل «نتائج»، واتصلح لـ `n % 100`. 6/6 اختبارات ناجحة. اللقطات: `docs/ui/2026-12-04-admin-today-icon.png` و`docs/ui/2026-12-04-services-filters-desktop.png`.

### 2026-12-04 · a11y contrast on dark surfaces
Measured on the live staging page with a computed-style contrast walker (every
leaf text node, effective background resolved up the tree, WCAG 2.2 AA
thresholds 4.5:1 normal / 3:1 large):

| finding | where | before | after |
|---|---|---|---|
| React Router `NavLink` adds `.active`, no rule styled it, so the current nav item fell back to the accent colour | header nav (client + admin), dark | `#0B7A83` on `#083337` = 2.68:1 | `--accent-soft` pill + `--lime` text in dark = 6.5:1; pill + `--accent` in light |
| bottom tabbar current tab | client, dark, 390 | `--accent` on dark surface = 3.2:1 | `--lime` = 7.8:1 |
| `.pl-url` (13px link) | platform / admin footer, dark | `--accent` on `#162225` = 3.2:1 | `--lime` = 7.8:1 |

Verified after deploy: 0 contrast failures over 106 text nodes (client home) and
70 (admin bookings) in dark; light mode unchanged except the nav pill.

Not covered yet: contrast at 390 in dark was not re-measured (the tabbar rule was
applied by inspection of the same token pair, not by a 390 render); focus
indicators, reduced-motion coverage and heading order are still open.

### 2026-12-04 · heading outline
- Footer `h4` → `h2` (`.site-foot h4` → `.site-foot h2`, `line-height:inherit`).
  Proven by full position+style fingerprint at 390: 361 elements, 4 diffs, the
  two headings changed tag only — same x/y/w/h/font-size/weight/line-height.
- Service card heading left at `h3`. It is one shared `.svc` component: on
  /services the `h2` kept 18px and the same 44px box, but on the home page the
  same change rendered 27.3px and grew the section by 121px (968 → 1089). Reverted
  in c4e107e4. Correct fix is a level prop: h2 on /services, h3 under the home
  page's «خدماتنا» h2.

### 2026-12-04 · dark-mode contrast at 390 (measured, not assumed)
6 failures found on /bookings at 390 in dark: `.ins-grp h3`,
`.ins-sec summary::after` and the current `.tabs` button, all `--accent` on a
dark card = 3.2:1. Fixed with `--lime` (7.8:1). After deploy: 0 failures over
105 (home), 39 (services), 55 (bookings), 69 (admin bookings) text nodes.

### 2026-12-04 · focus indicator, reduced motion, service-card heading level
- Focus: every interactive element measured at 390 by focusing it and reading the
  computed outline colour against the surface behind it (the parent's background,
  because `outline-offset` puts the ring outside the element). 39 elements, min
  ratio 5.65:1, zero below the 3:1 that 1.4.11 asks for. `--focus` is owned at
  runtime by `lib/brand.ts` (lifted in dark), so a CSS dark override would have
  been dead code — removed. Form fields got a real ring back: they had
  `outline:none` and only an 18% halo.
- Reduced motion: CSS was already neutralised globally (`*,*::before,*::after`
  duration overrides in app.css and motion.css). The gap was JS scrolling:
  `window.scrollTo` in Booking.tsx and `scrollIntoView` in ErrorLayer.tsx now go
  through `lib/motion.ts`, which returns `auto` when
  `prefers-reduced-motion: reduce` matches. Proof is code-level, not a rendered
  measurement (the media feature cannot be emulated from the tool surface).
- Service card heading level: `SvcCard` takes `level` (default 3, `2` on
  /services). Fingerprint before/after deploy: home 390 and 1280 **0 changes** in
  361 elements; /services 390 and 1280 **4 changes each**, every one an
  H3→H2 with identical x/y/w/h/font-size/weight/line-height. Outline is now
  h1 → h2 (cards) → h2 (footer) on /services and h1 → h2 → h3 → h2 on home.

### 2026-12-04 · focus per route, and why the ring needed two specificity fixes
Measured at 390 by focusing each interactive element and comparing the computed
outline colour with the surface behind it (the parent's background):

| route | elements | min ratio | below 3:1 | no indicator |
|---|---|---|---|---|
| /admin/bookings | 35 | 6.79 | 0 | 0 |
| /admin/content | 35 | 6.79 | 0 | 0 |
| /admin/settings | 35 | 6.79 | 0 | 0 |
| /book (step 1) | 6 | 6.52 | 0 | 4, all `button.opt[disabled]` (exempt) |
| /login | 21 | 5.65 | 0 | 0 |
| login fields | 2 inputs | 6.79 vs field bg | 0 | 0 |

Two real bugs the measurement exposed, both specificity:
1. `input:focus{outline:none}` cancelled the global `:focus-visible` ring whenever
   the heuristic did not match — fixed with an explicit `input:focus` ring.
2. `.inp:focus` (0,2,0) outranked `input:focus` (0,1,1), so the ring still did not
   render on real fields — fixed with `.inp:focus,.inp:focus-visible`.

Caveat recorded: light-mode ring colour is `tokens.css` `--focus: #0B7A83`
(4.9:1 on white, computed). It was not measured live because `brand.ts` writes the
theme as inline custom properties, so flipping `data-mode` by hand does not
re-render them; the earlier "light mode min 5.65" line in this file was measured
that way and is not valid.

### 2026-12-04 · states: retry on error
Works, Gallery and My bookings error states now carry a «جرّب تاني» action
(`reload()` in `useList`, `load()` in Bookings) instead of a dead "try again"
sentence. Loading skeletons already existed on all three. Implemented and
typechecked; not yet exercised against a real failed request (the app uses axios,
so overriding `window.fetch` in the page does not produce a failure).
