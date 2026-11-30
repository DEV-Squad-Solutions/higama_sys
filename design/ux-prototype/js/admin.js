/* شاشات الأدمن: إدارة بيانات المركز والموقع. بتغيّر S.clinic وده اللي بيحرّك الموقع العام. */
const ADMIN = (() => {
  let X; // السياق من app.js
  const T = { info: ["building", "بيانات المركز"], contact: ["phone", "التواصل"], hours: ["clock", "مواعيد العمل"], location: ["map-location-dot", "الموقع والفروع"], gallery: ["images", "معرض الأعمال"], services: ["hand-holding-heart", "الخدمات"], works: ["briefcase", "سابقة الأعمال"], users: ["users", "المستخدمون"] };
  const TABS = () => Object.keys(T).filter((k) => canTab(k));
  const A = { tab: "info", draft: null, errors: {}, showErr: false, saved: null, edit: null, map: null, dirtyTick: 0 };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const dirty = () => JSON.stringify(A.draft) !== JSON.stringify(X.S.clinic);
  const get = (o, p) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
  const setp = (o, p, v) => { const ks = p.split("."); const last = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[last] = v; };

  /* ───── التحقق ───── */
  function validate(c) {
    const e = {};
    if (!c.nameEn.trim()) e.nameEn = ["info", "اسم المركز بالإنجليزي مطلوب"];
    if (c.about.trim().length < 20) e.about = ["info", "نص «من نحن» قصير جداً (٢٠ حرف على الأقل)"];
    if (c.phone && !/^\+?\d{8,15}$/.test(c.phone.replace(/[\s-]/g, ""))) e.phone = ["contact", "رقم الهاتف غير صحيح، مثال: 01031830595"];
    if (c.whatsapp && !/^(\+?20|0)?1[0125]\d{8}$/.test(c.whatsapp.replace(/[\s-]/g, ""))) e.whatsapp = ["contact", "رقم واتساب غير صحيح، مثال: 01031830595"];
    c.social.forEach((s, i) => { if (!/^https:\/\/[^\s.]+\.[^\s]+$/.test(s.url)) e["social." + i + ".url"] = ["contact", "الرابط لازم يبدأ بـ https://"]; });
    if (c.hours) c.hours.forEach((h, i) => { if (h.open && h.to <= h.from) e["hours." + i] = ["hours", "وقت الإغلاق لازم يكون بعد وقت الفتح"]; });
    c.branches.forEach((b, i) => {
      if (!b.name.trim()) e["branches." + i + ".name"] = ["location", "اسم الفرع مطلوب"];
      if (!(b.lat >= -90 && b.lat <= 90) || !(b.lng >= -180 && b.lng <= 180) || b.lat === "" || b.lng === "") e["branches." + i + ".geo"] = ["location", "حدد موقع الفرع على الخريطة أو اكتب خط العرض والطول"];
      if (b.mapsUrl && !/^https:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.[a-z.]+)/.test(b.mapsUrl)) e["branches." + i + ".mapsUrl"] = ["location", "ده مش رابط خرائط جوجل"];
    });
    return e;
  }
  const err = (k) => (A.showErr && A.errors[k] ? A.errors[k][1] : "");
  const errCount = (tab) => (A.showErr ? Object.values(A.errors).filter((x) => x[0] === tab).length : 0);

  /* ───── مكوّنات ───── */
  const ic = (n, c) => X.ic(n, c);
  const field = (label, path, o = {}) => {
    const v = get(A.draft, path) ?? ""; const m = err(path);
    return `<div class="fld ${m ? "bad" : ""}"><label for="f-${path}">${label}${o.req ? ' <span class="req">*</span>' : ""}${o.opt ? ' <span class="opt-l">(اختياري)</span>' : ""}</label>
    ${o.area ? `<textarea id="f-${path}" class="inp" data-d="${path}" rows="${o.rows || 4}" ${o.max ? `maxlength="${o.max}"` : ""}>${X.esc(v)}</textarea>` : `<input id="f-${path}" class="inp" data-d="${path}" value="${X.esc(v)}" ${o.dir ? `dir="${o.dir}"` : ""} ${o.ph ? `placeholder="${o.ph}"` : ""} ${o.type ? `type="${o.type}"` : ""} ${o.inputmode ? `inputmode="${o.inputmode}"` : ""}>`}
    ${o.hint && !m ? `<div class="hint">${o.hint}</div>` : ""}<div class="msg">${ic("circle-exclamation")}${m}</div></div>`;
  };
  function secInfo() {
    const c = A.draft;
    return `<div class="card">
      <h2 class="ah">الهوية</h2>
      <div class="logo-up">${X.logoMark(c, 64)}<div class="stack" style="flex:1"><div><b>شعار المركز</b><div class="hint">PNG أو JPG أو WebP أو SVG، حتى ٢ ميجا، مربع ويفضل ٥١٢×٥١٢</div></div>
        <div class="row"><label class="btn sm sec" for="logo-file" tabindex="0">${ic("upload")}رفع شعار جديد</label><input type="file" id="logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" class="sr" data-adm-file="logo"><button class="btn sm ghost" data-adm="logo-reset">${ic("rotate-left")}الرجوع للشعار الأصلي</button></div>
        ${A.logoErr ? `<div class="msg" style="display:flex">${ic("circle-exclamation")}${A.logoErr}</div>` : ""}</div></div>
      ${field("اسم المركز (English)", "nameEn", { req: true, dir: "ltr" })}
      ${field("اسم المركز (عربي)", "nameAr", { opt: true, ph: "مثال: الشراوي ريكفري", hint: "لو فاضي، الموقع بيعرض الاسم الإنجليزي فقط (زي الموقع الحالي)." })}
      ${field("الوصف المختصر", "tagline", { hint: "بيظهر فوق عنوان الصفحة الرئيسية." })}</div>
    <div class="card" style="margin-top:14px"><h2 class="ah">النصوص</h2>
      ${field("من نحن", "about", { area: true, rows: 5, req: true, max: 600, hint: `<span id="cnt">${num(c.about.length)}</span> / ٦٠٠ · بيظهر في الصفحة الرئيسية وصفحة «من نحن».` })}
      ${field("شعار الفوتر (جملة قصيرة)", "footerTag", { max: 60, hint: "بتظهر فوق نص الفوتر." })}
      ${field("نص الفوتر", "footerAbout", { area: true, rows: 3, max: 220, hint: "جملتين بحد أقصى، بتظهر أسفل كل الصفحات." })}</div>`;
  }
  const num = (n) => Number(n).toLocaleString("ar-EG");
  const SOC = { facebook: "فيسبوك", tiktok: "تيك توك", instagram: "إنستجرام", youtube: "يوتيوب", x: "إكس (تويتر)" };
  function secContact() {
    const c = A.draft;
    return `<div class="card"><h2 class="ah">أرقام التواصل</h2>
      ${field("رقم الهاتف", "phone", { dir: "ltr", inputmode: "tel", hint: "بيظهر في زر «اتصل الآن» وفي الفوتر." })}
      ${field("رقم واتساب", "whatsapp", { dir: "ltr", inputmode: "tel", hint: "بيفتح محادثة واتساب مباشرة." })}</div>
    <div class="card" style="margin-top:14px"><h2 class="ah">روابط التواصل الاجتماعي</h2>
      ${c.social.length ? c.social.map((s, i) => `<div class="soc-row"><select class="inp" data-d="social.${i}.k" aria-label="المنصة">${Object.entries(SOC).map(([k, l]) => `<option value="${k}" ${k === s.k ? "selected" : ""}>${l}</option>`).join("")}</select>
        <div class="fld ${err(`social.${i}.url`) ? "bad" : ""}" style="margin:0;flex:1"><input class="inp" dir="ltr" data-d="social.${i}.url" value="${X.esc(s.url)}" aria-label="الرابط" placeholder="https://"><div class="msg">${ic("circle-exclamation")}${err(`social.${i}.url`)}</div></div>
        <button class="btn sm ghost" data-adm="soc-del" data-v="${i}" aria-label="حذف الرابط">${ic("trash")}</button></div>`).join("") : `<p class="muted">مفيش روابط. الأيقونات مش هتظهر في الفوتر.</p>`}
      <button class="btn sm sec" style="margin-top:12px" data-adm="soc-add">${ic("plus")}إضافة رابط</button></div>`;
  }
  const PRESETS = { std: () => DAYN_H(10, 21, [6]), all: () => DAYN_H(9, 22, []) };
  const DAYN_H = (a, b, off) => Array.from({ length: 7 }, (_, i) => ({ open: !off.includes(i), from: String(a).padStart(2, "0") + ":00", to: String(b).padStart(2, "0") + ":00" }));
  const DAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
  function secHours() {
    const c = A.draft;
    if (!c.hours) return `<div class="card state" style="padding:40px 20px"><div class="big">${ic("clock")}</div><h3>لسه مفيش مواعيد عمل</h3><p>مواعيد العمل مش موجودة في الموقع الحالي. حدّدها وهتظهر للعملاء في قسم «تواصل معنا».</p><div class="row" style="justify-content:center"><button class="btn" data-adm="hours-preset" data-v="std">${ic("wand-magic-sparkles")}١٠ ص إلى ٩ م، إجازة الجمعة</button><button class="btn sec" data-adm="hours-preset" data-v="all">كل الأيام ٩ ص إلى ١٠ م</button></div></div>`;
    return `<div class="card"><div class="row" style="justify-content:space-between"><h2 class="ah" style="margin:0">مواعيد العمل الأسبوعية</h2><button class="btn sm ghost" data-adm="hours-clear">${ic("eraser")}مسح الكل</button></div>
      <div class="hrs">${c.hours.map((h, i) => `<div class="hr ${err("hours." + i) ? "bad" : ""}"><div class="hrow"><button type="button" class="sw sm" role="switch" aria-checked="${h.open}" data-adm="hours-toggle" data-v="${i}" aria-label="${DAYS[i]}"><b>${DAYS[i]}</b><span class="knob"></span></button>
        ${h.open ? `<div class="times"><input type="time" class="inp" data-d="hours.${i}.from" value="${h.from}" aria-label="من"><span class="muted">إلى</span><input type="time" class="inp" data-d="hours.${i}.to" value="${h.to}" aria-label="إلى"></div>` : `<span class="muted" style="margin-inline-start:auto">إجازة</span>`}</div>
        <div class="msg" ${err("hours." + i) ? 'style="display:flex"' : ""}>${ic("circle-exclamation")}${err("hours." + i)}</div></div>`).join("")}</div>
      <button class="btn sm sec" style="margin-top:12px" data-adm="hours-copy">${ic("copy")}نسخ مواعيد أول يوم مفتوح لباقي الأيام المفتوحة</button></div>`;
  }
  function secLocation() {
    const c = A.draft;
    if (!c.branches.length) return `<div class="card state" style="padding:40px 20px"><div class="big">${ic("map-location-dot")}</div><h3>مفيش أي فرع</h3><p>أضف الفرع الأول وحدد مكانه على الخريطة. هيظهر في الموقع وفي رابط الخريطة بالفوتر.</p><button class="btn" data-adm="br-add">${ic("plus")}إضافة فرع</button></div>`;
    return `<div class="stack">${c.branches.map((b, i) => {
      const open = A.edit === b.id; const ge = err(`branches.${i}.geo`);
      return `<div class="card br ${open ? "open" : ""}"><div class="brh"><div class="ic">${ic("location-dot")}</div><div style="flex:1;min-width:0"><b>${X.esc(b.name || "فرع بدون اسم")}</b> ${b.primary ? '<span class="tag ok">الرئيسي</span>' : ""}<div class="muted" style="font-size:14px">${X.esc(b.address || "العنوان النصي غير مُدخل")} · <span dir="ltr">${(+b.lat).toFixed(5)}, ${(+b.lng).toFixed(5)}</span></div></div>
        <button class="btn sm ${open ? "" : "sec"}" data-adm="br-edit" data-v="${b.id}" aria-expanded="${open}">${open ? "إغلاق" : ic("pen") + "تعديل"}</button></div>
        ${open ? `<div class="brb">
          ${field("اسم الفرع", `branches.${i}.name`, { req: true })}
          ${field("العنوان", `branches.${i}.address`, { opt: true, ph: "المحافظة، المدينة، الشارع، علامة مميزة", hint: "بيظهر للعملاء في قسم «تواصل معنا»." })}
          <div class="fld ${err(`branches.${i}.mapsUrl`) ? "bad" : ""}"><label for="mu">رابط خرائط جوجل <span class="opt-l">(اختياري)</span></label><div class="row" style="flex-wrap:nowrap"><input id="mu" class="inp" dir="ltr" data-d="branches.${i}.mapsUrl" value="${X.esc(b.mapsUrl || "")}" placeholder="https://maps.app.goo.gl/..."><button class="btn sm sec" data-adm="br-parse" data-v="${i}">${ic("wand-magic-sparkles")}استخراج</button></div>
            <div class="hint">${A.parseMsg && A.parseMsg[0] === i ? A.parseMsg[1] : "الصق الرابط الكامل وهنحدد الدبوس تلقائياً. الروابط المختصرة بتفتح زي ما هي، وحرّك الدبوس لتحديد المكان."}</div><div class="msg">${ic("circle-exclamation")}${err(`branches.${i}.mapsUrl`)}</div></div>
          <div class="fld ${ge ? "bad" : ""}"><span class="flbl">مكان الدبوس على الخريطة</span><div class="mapbox"><div id="lmap" class="lmap" role="application" aria-label="خريطة لتحديد موقع الفرع"></div><button class="btn sm locate" data-adm="br-locate" data-v="${i}">${ic("crosshairs")}موقعي الحالي</button></div>
            <div class="hint">اسحب الدبوس أو اضغط على الخريطة لتحريكه.</div>
            <div class="geo"><div><label for="la">خط العرض</label><input id="la" class="inp" dir="ltr" inputmode="decimal" data-d="branches.${i}.lat" data-num="1" value="${b.lat}"></div><div><label for="lo">خط الطول</label><input id="lo" class="inp" dir="ltr" inputmode="decimal" data-d="branches.${i}.lng" data-num="1" value="${b.lng}"></div></div><div class="msg">${ic("circle-exclamation")}${ge}</div></div>
          <div class="row" style="justify-content:space-between;margin-top:14px"><button class="sw" style="max-width:300px" role="switch" aria-checked="${!!b.primary}" data-adm="br-primary" data-v="${b.id}"><span><b>الفرع الرئيسي</b><br><span class="muted" style="font-size:13px">اللي بيظهر في الفوتر والخريطة</span></span><span class="knob"></span></button>
            <button class="btn sm ghost" style="color:var(--danger)" data-adm="br-del" data-v="${b.id}">${ic("trash")}حذف الفرع</button></div></div>` : ""}</div>`; }).join("")}
      <button class="btn sec" data-adm="br-add">${ic("plus")}إضافة فرع</button></div>`;
  }
  const preview = () => { const c = A.draft; const pb = c.branches.find((b) => b.primary) || c.branches[0]; return `<div class="pv"><div class="pvh"><b>${ic("eye")} كده هيظهر في الموقع</b><span class="tag ${dirty() ? "warn" : "ok"}">${dirty() ? "غير محفوظ" : "محفوظ"}</span></div>
      <div class="pvs"><div class="pvl">الهيدر</div><div class="logo">${X.logoMark(c, 44)}<span><b dir="ltr">${X.esc(c.nameEn || "—")}</b>${c.nameAr ? `<small>${X.esc(c.nameAr)}</small>` : ""}</span></div></div>
      <div class="pvs"><div class="pvl">من نحن</div><p class="muted" style="font-size:14px">${X.esc(c.about)}</p></div>
      <div class="pvs" style="zoom:.85"><div class="pvl">تواصل معنا</div>${X.contactBlock(c).replace('<h2>تواصل معنا</h2>', "").replace(/class="sect"/, 'class=""')}</div>
      <div class="pvs" style="zoom:.7"><div class="pvl">الفوتر</div>${X.footer(c)}</div></div>`; };

  /* ───── الصفحة ───── */
  function render(r) {
    if (ROLE === "user" || !PERSONA) return `<div class="wrap">${PLAT.gate()}</div>`;
    if (!A.draft) { A.draft = clone(X.S.clinic); A.errors = {}; }
    if (!TABS().length) return `<div class="wrap">${X.stateBox("err", "lock", "مفيش صلاحيات متاحة ليك", "اطلب من صاحب المركز يديك صلاحيات.", `<a class="btn" href="#/profile">${ic("id-card")}ملفي</a>`)}</div>`;
    A.tab = TABS().includes(r.parts[1]) ? r.parts[1] : TABS()[0];
    const st = r.params.get("state");
    A.errors = validate(A.draft);
    const isG = ["gallery", "services", "works", "users"].includes(A.tab);
    const body = A.tab === "gallery" ? GAL.adminView(r) : A.tab === "services" ? SVA.adminView(r) : A.tab === "works" ? WORKS.adminView(r) : A.tab === "users" ? PLAT.usersView("center") : { info: secInfo, contact: secContact, hours: secHours, location: secLocation }[A.tab]();
    const d = dirty(), nerr = Object.keys(A.errors).length;
    const nav = [["overview", "chart-pie", "نظرة عامة"], ["bookings", "calendar-days", "الحجوزات"], ["consultations", "user-doctor", "الاستشارات"], ["users", "users", "العملاء"], ["schedule", "clock", "الجدول"], ["reports", "chart-line", "التقارير"]];
    return `<div class="adm"><aside class="adm-side">${ROLE === "super" ? `<a class="ni back-plat" href="#/platform">${ic("arrow-right")}<span>لوحة المنصة</span></a>` : ""}<div class="alogo">${X.logoMark(X.S.clinic, 40)}<div><b dir="ltr">${X.esc(X.S.clinic.nameEn)}</b><small>لوحة التحكم</small></div></div>
      <nav>${nav.map(([k, i, l]) => `<span class="ni dis" title="موجودة في لوحة الأدمن الحالية">${ic(i)}<span>${l}</span></span>`).join("")}${canTab("info") ? `<a class="ni ${isG ? "" : "on"}" href="#/admin/info" ${isG ? "" : 'aria-current="page"'}>${ic("gear")}<span>إعدادات المركز</span></a>` : ""}${canTab("services") ? `<a class="ni ${A.tab === "services" ? "on" : ""}" href="#/admin/services" ${A.tab === "services" ? 'aria-current="page"' : ""}>${ic("hand-holding-heart")}<span>الخدمات</span></a>` : ""}${canTab("works") ? `<a class="ni ${A.tab === "works" ? "on" : ""}" href="#/admin/works" ${A.tab === "works" ? 'aria-current="page"' : ""}>${ic("briefcase")}<span>سابقة الأعمال</span></a>` : ""}${canTab("gallery") ? `<a class="ni ${A.tab === "gallery" ? "on" : ""}" href="#/admin/gallery" ${A.tab === "gallery" ? 'aria-current="page"' : ""}>${ic("images")}<span>معرض الأعمال</span></a>` : ""}${canTab("users") ? `<a class="ni ${A.tab === "users" ? "on" : ""}" href="#/admin/users" ${A.tab === "users" ? 'aria-current="page"' : ""}>${ic("users")}<span>المستخدمون</span></a>` : ""}${ROLE === "super" ? `<a class="ni ${A.tab === "companies" ? "on" : ""}" href="#/admin/companies" ${A.tab === "companies" ? 'aria-current="page"' : ""}>${ic("city")}<span>الشركات</span></a>` : ""}</nav>
      <div class="side-tabs"><small>أقسام الإعدادات</small>${TABS().map((k) => [k, T[k]]).map(([k, [i, l]]) => `<a class="ni ${A.tab === k ? "on" : ""}" href="#/admin/${k}" ${A.tab === k ? 'aria-current="page"' : ""}>${ic(i)}<span>${l}</span></a>`).join("")}</div>
      ${AUTH.navMode(true)}
      ${PLAT.personaBox()}
      <a class="ni" href="#/" style="margin-top:auto">${ic("arrow-up-right-from-square")}<span>عرض الموقع</span></a></aside>
    <div class="adm-main"><header class="adm-top"><div>${AUTH.navTools()}${A.tab === "users" ? `<h1>مستخدمو المركز</h1><p class="muted">أدمن ومستخدمو هذا المركز بس.</p>` : A.tab === "works" ? `<h1>سابقة الأعمال</h1><p class="muted">ضيف مشاريعك وجهاتك وفعالياتك السابقة. بتظهر في الصفحة الرئيسية وصفحة «سابقة الأعمال».</p>` : A.tab === "services" ? `<h1>الخدمات</h1><p class="muted">ضيف أو عدّل أو احذف خدمة، واختار الأيقونة. التغيير بيظهر في الموقع وصفحة الحجز.</p>` : A.tab === "gallery" ? `<h1>معرض الأعمال</h1><p class="muted">البوستات اللي بتظهر في الموقع. لازم موافقة صاحب الصورة قبل النشر.</p>` : `<h1>إعدادات المركز</h1><p class="muted">كل اللي بتغيّره هنا بيظهر مباشرة في الموقع: الهيدر، الفوتر، قسم التواصل، الخريطة، و«من نحن».</p>`}</div><a class="btn sm ghost adm-view" href="#/">${ic("arrow-up-right-from-square")}الموقع</a></header>
      ${A.tab === "info" ? AUTH.linkCard(CO_ID) : ""}
      <div class="atabs" role="tablist">${TABS().map((k) => [k, T[k]]).map(([k, [i, l]]) => `<a role="tab" href="#/admin/${k}" aria-selected="${A.tab === k}">${ic(i)}<span>${l}</span>${errCount(k) ? `<em class="dot" aria-label="${errCount(k)} أخطاء">${errCount(k)}</em>` : ""}</a>`).join("")}</div>
      <div class="${isG ? "gal-wrap" : "adm-grid"}"><div class="adm-form">${st === "loading" && !isG ? `<div class="stack">${X.skCards(3)}</div>` : st === "error" ? X.stateBox("err", "wifi", "تعذر تحميل الإعدادات", "جرّب تاني، ومفيش حاجة اتغيرت.", `<a class="btn" href="#/admin/${A.tab}">${ic("rotate-right")}إعادة المحاولة</a>`) : body}
        ${A.showErr && nerr ? `<div class="notice err" role="alert" style="margin-top:14px">${ic("circle-exclamation")}<span>في ${num(nerr)} ${nerr > 2 ? "أخطاء" : "خطأ"} لازم تتصلح قبل الحفظ. التبويبات اللي فيها أخطاء عليها رقم أحمر.</span></div>` : ""}</div>
        ${isG ? "" : `<aside class="adm-prev"><details class="pvd" open><summary class="pvsum">${ic("eye")} معاينة على الموقع</summary><div id="pv">${preview()}</div></details></aside>`}</div>
      ${isG ? "" : `<div class="sticky-act adm-save"><div class="in"><div class="sum" id="sv-sum">${saveSum()}</div><button class="btn ghost" data-adm="revert" ${d ? "" : 'aria-disabled="true"'}>${ic("rotate-left")}تراجع</button><button class="btn" data-adm="save" ${d ? "" : 'aria-disabled="true"'}>${ic("floppy-disk")}حفظ التغييرات</button></div></div>`}</div></div>`;
  }
  const saveSum = () => dirty() ? `<b>${ic("circle", "")} <span style="color:var(--warn)">تغييرات غير محفوظة</span></b><span class="muted">راجع المعاينة ثم احفظ</span>` : A.saved ? `<b style="color:var(--ok)">${ic("circle-check")} تم الحفظ</b><span class="muted">آخر حفظ: ${A.saved}</span>` : `<b>لا توجد تغييرات</b><span class="muted">البيانات الحالية هي اللي ظاهرة في الموقع</span>`;
  function refresh() { const pv = document.getElementById("pv"); if (pv) pv.innerHTML = preview(); const s = document.getElementById("sv-sum"); if (s) s.innerHTML = saveSum(); document.querySelectorAll('.adm-save .btn').forEach((b) => b.setAttribute("aria-disabled", dirty() ? "false" : "true")); const cnt = document.getElementById("cnt"); if (cnt) cnt.textContent = num(A.draft.about.length); }

  /* ───── الخريطة ───── */
  function after() {
    if (A.map) { try { A.map.remove(); } catch (e) {} A.map = null; }
    const el = document.getElementById("lmap"); if (!el || !window.L) return;
    const i = A.draft.branches.findIndex((b) => b.id === A.edit); if (i < 0) return;
    const b = A.draft.branches[i];
    const m = L.map(el, { scrollWheelZoom: false }).setView([b.lat, b.lng], 16);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
    const mk = L.marker([b.lat, b.lng], { draggable: true }).addTo(m);
    const upd = (ll) => { b.lat = +ll.lat.toFixed(6); b.lng = +ll.lng.toFixed(6); const la = document.getElementById("la"), lo = document.getElementById("lo"); if (la) la.value = b.lat; if (lo) lo.value = b.lng; refresh(); };
    mk.on("dragend", () => upd(mk.getLatLng()));
    m.on("click", (e) => { mk.setLatLng(e.latlng); upd(e.latlng); });
    A.map = m; A.mk = mk; setTimeout(() => m.invalidateSize(), 200);
  }
  function parseMaps(url) {
    let m = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || url.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/);
    return m ? [+m[1], +m[2]] : null;
  }

  /* ───── الأحداث ───── */
  function rerender(keep = true) { X.UI.keep = keep; X.render(); }
  function click(a, el) {
    const v = el.dataset.v, c = A.draft;
    switch (a) {
      case "soc-add": c.social.push({ k: "instagram", url: "" }); rerender(); break;
      case "soc-del": c.social.splice(+v, 1); rerender(); break;
      case "hours-preset": c.hours = PRESETS[v](); rerender(); break;
      case "hours-clear": c.hours = null; rerender(); break;
      case "hours-toggle": c.hours[+v].open = !c.hours[+v].open; rerender(); break;
      case "hours-copy": { const f = c.hours.find((h) => h.open); if (f) c.hours.forEach((h) => { if (h.open) { h.from = f.from; h.to = f.to; } }); rerender(); X.toast("تم نسخ المواعيد"); break; }
      case "br-edit": A.edit = A.edit === +v ? null : +v; A.parseMsg = null; rerender(); break;
      case "br-add": { const id = Date.now(); c.branches.push({ id, name: "", address: "", lat: 30.0444, lng: 31.2357, mapsUrl: "", primary: !c.branches.length }); A.edit = id; rerender(); break; }
      case "br-primary": c.branches.forEach((b) => (b.primary = b.id === +v)); rerender(); break;
      case "br-del": { const b = c.branches.find((x) => x.id === +v); X.sheet(`<h3>حذف الفرع؟</h3><p>${X.esc(b.name || "فرع بدون اسم")} هيتشال من الموقع بعد الحفظ.</p><div class="row"><button class="btn danger" data-adm="br-del-yes" data-v="${v}">نعم، احذف</button><button class="btn sec" data-a="closesheet">رجوع</button></div>`); break; }
      case "br-del-yes": { const was = c.branches.find((b) => b.id === +v); c.branches = c.branches.filter((b) => b.id !== +v); if (was.primary && c.branches[0]) c.branches[0].primary = true; A.edit = null; X.closeSheet(); rerender(); X.toast("اتحذف الفرع (لسه محتاج حفظ)"); break; }
      case "br-parse": { const b = c.branches[+v]; const r = parseMaps(b.mapsUrl || ""); if (r) { [b.lat, b.lng] = r; A.parseMsg = [+v, "تم تحديد الدبوس من الرابط."]; } else A.parseMsg = [+v, "الرابط ده مختصر ومفيهوش إحداثيات. حرّك الدبوس على الخريطة أو اكتبها يدوي."]; rerender(); break; }
      case "br-locate": navigator.geolocation?.getCurrentPosition((p) => { const b = c.branches[+v]; b.lat = +p.coords.latitude.toFixed(6); b.lng = +p.coords.longitude.toFixed(6); rerender(); }, () => X.toast("مقدرناش نحدد موقعك. اسحب الدبوس بدلاً من كده.", "err")); break;
      case "logo-reset": c.logo = companyClinic(CO_ID).logo; A.logoErr = null; rerender(); break;
      case "revert": if (dirty()) { A.draft = clone(X.S.clinic); A.showErr = false; A.edit = null; rerender(); X.toast("رجعنا للنسخة المحفوظة"); } break;
      case "save": {
        if (!dirty()) return;
        const e = validate(c); A.errors = e; A.showErr = true;
        if (Object.keys(e).length) { const first = Object.values(e)[0][0]; if (first !== A.tab) { location.hash = "#/admin/" + first; } else rerender(); X.toast("في بيانات محتاجة تصليح", "err"); return; }
        X.S.clinic = clone(c); X.save(); A.showErr = false; A.saved = new Date().toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" }); rerender(); X.toast("تم حفظ التغييرات وظهرت في الموقع"); break;
      }
    }
  }
  function init(ctx) {
    X = ctx;
    document.addEventListener("click", (ev) => { const el = ev.target.closest("[data-adm]"); if (el && A.draft) click(el.dataset.adm, el); });
    document.addEventListener("input", (ev) => {
      const el = ev.target.closest("[data-d]"); if (!el || !A.draft) return;
      let v = el.value; if (el.dataset.num) { v = v === "" ? "" : parseFloat(v); }
      setp(A.draft, el.dataset.d, v);
      if (el.tagName === "SELECT") rerender(); else refresh();
      if (A.showErr) { A.errors = validate(A.draft); }
    });
    document.addEventListener("change", (ev) => {
      const f = ev.target.closest("[data-adm-file]"); if (!f || !f.files[0]) return;
      const file = f.files[0];
      if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) { A.logoErr = "نوع الملف غير مدعوم. استخدم PNG أو JPG أو WebP أو SVG."; rerender(); return; }
      if (file.size > 2 * 1024 * 1024) { A.logoErr = "حجم الصورة أكبر من ٢ ميجا (" + (file.size / 1048576).toFixed(1) + " ميجا)."; rerender(); return; }
      const rd = new FileReader(); rd.onload = () => { A.draft.logo = rd.result; A.logoErr = null; rerender(); }; rd.readAsDataURL(file);
    });
    window.addEventListener("hashchange", () => { if (!location.hash.startsWith("#/admin")) { A.edit = null; } });
  }
  return { init, render, after, _A: A };
})();
