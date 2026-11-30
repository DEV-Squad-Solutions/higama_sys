/* نموذج تفاعلي (بدون باك إند). كل البيانات تمثيلية وتتخزن في sessionStorage. */
(() => {
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ic = (n, c = "") => `<i class="fa-solid fa-${n} ${c}" aria-hidden="true"></i>`;
const LOC = LANG === "en" ? "en-US" : "ar-EG";
const num = (n) => Number(n).toLocaleString(LOC);
const money = (n) => (LANG === "en" ? `EGP ${num(n)}` : `${num(n)} ج.م`);
const logoMark = (c, sz) => c.logo ? `<img src="${esc(c.logo)}" alt="" width="${sz}" height="${sz}">` : `<span class="lmark" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz * .5)}px" aria-hidden="true">${esc((c.nameEn || "?").trim()[0] || "?")}</span>`;

/* ───── الحالة ───── */
const PHONE_RE = /^(?:\+?20|0)?1[0125]\d{8}$/;
const normPhone = (v) => String(v || "").replace(/[\s\-()]/g, "").replace(/^\+?20/, "0").replace(/^(?=1)/, "0");
/* who is booking: the signed-in account, or a guest who gives a name and a phone */
const who = () => SESSION ? { uid: SESSION.id, name: SESSION.name, phone: SESSION.phone || "", email: SESSION.email || "" } : { uid: null, name: (S.bk.f.gname || "").trim(), phone: normPhone(S.bk.f.gphone), email: "" };
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const seed = [
  { ref: "ER-9F3K2A", sid: 22, date: dayKey(addDays(2)), h: 17, status: "pending", paid: false },
  { ref: "ER-4TQ7LM", sid: 24, date: dayKey(addDays(6)), h: 12, status: "confirmed", paid: true },
  { ref: "ER-2X8P4L", sid: 27, date: dayKey(addDays(-9)), h: 18, status: "done", paid: true },
  { ref: "ER-7B1C9D", sid: 28, date: dayKey(addDays(-20)), h: 11, status: "canceled", paid: false },
];
const saved = JSON.parse(sessionStorage.getItem(ck("er-proto")) || "null");
const S = saved || { bk: { sid: null, date: null, h: null, auto: false, f: {} }, list: CO_ID === "er" ? seed : [], last: null, taken: [], clinic: JSON.parse(JSON.stringify(companyClinic(CO_ID))) };
if (!S.clinic) S.clinic = JSON.parse(JSON.stringify(companyClinic(CO_ID)));
/* bookings persist across visits (localStorage) so a signed-in customer keeps their history; the in-progress draft stays per-tab */
{ const kept = LS.get(ck("er-bk-list"), null); if (Array.isArray(kept)) S.list = kept; }
const save = () => { sessionStorage.setItem(ck("er-proto"), JSON.stringify(S)); LS.set(ck("er-bk-list"), S.list); };
const UI = { dev: "ok", conflict: false, loaded: { svc: false, bk: false }, submitting: false, errors: null, tab: "up", filter: "all", page: 1, devOpen: false, notice: null };

/* ───── التوافر (مولّد ثابت) ───── */
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const HOURS = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
function slotsFor(key, idx) {
  const d = new Date(key + "T12:00");
  if (d.getDay() === 5) return { closed: true, list: [] };
  const now = new Date();
  const list = HOURS.filter((h) => !(idx === 0 && h <= now.getHours() + 1)).map((h) => ({
    h, booked: idx === 3 || hash(key + h) % 100 < 34 || S.taken.includes(key + "|" + h),
  }));
  return { closed: false, list };
}
const DAYS = Array.from({ length: 14 }, (_, i) => { const d = addDays(i); return { i, d, key: dayKey(d) }; });
const avail = (day) => { const s = slotsFor(day.key, day.i); const free = s.list.filter((x) => !x.booked); return { ...s, free, full: !s.closed && free.length === 0 }; };
function nextAvail() { for (const day of DAYS) { const a = avail(day); if (a.free.length) return { key: day.key, h: a.free[0].h, i: day.i }; } return null; }
const fmtTime = (h) => new Date(2000, 0, 1, h).toLocaleTimeString(LOC, { hour: "numeric", minute: "2-digit" });
const fmtLong = (key) => new Date(key + "T12:00").toLocaleDateString(LOC, { weekday: "long", day: "numeric", month: "long" });
const rel = (key) => { const diff = Math.round((new Date(key + "T12:00") - addDays(0)) / 864e5); return diff === 0 ? "اليوم" : diff === 1 ? "غداً" : fmtLong(key); };
const GONE = { id: 0, name: "خدمة غير متاحة", cat: "other", dur: 0, price: 0, desc: "", img: "", icon: "circle-question" };
const svc = (id) => SERVICES.find((s) => s.id === id) || GONE;
const C = () => S.clinic;
const ct = (c, k) => (LANG === "en" && c[k + "En"] ? c[k + "En"] : c[k]);
const waUrl = (n) => "https://wa.me/" + String(n).replace(/^0/, "20");
const telUrl = (n) => "tel:+" + String(n).replace(/^0/, "20");
const primary = () => C().branches.find((b) => b.primary) || C().branches[0];
const svcImg = (s, sz = 56) => s.icon ? `<span class="simg sicon" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz * .42)}px">${ic(s.icon)}</span>` : `<img class="simg" src="${s.img}" alt="" width="${sz}" height="${sz}" loading="lazy">`;
const DAYN = ["السبت","الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة"];
const per = (h) => (h < 12 ? "morning" : h < 17 ? "noon" : "evening");
const PER = { morning: ["cloud-sun", "صباحاً"], noon: ["sun", "ظهراً"], evening: ["moon", "مساءً"] };

/* ───── Router ───── */
function route() {
  const raw = location.hash.slice(1) || "/";
  const [path, q = ""] = raw.split("?");
  const params = new URLSearchParams(q);
  return { path, params, parts: path.split("/").filter(Boolean) };
}
const go = (p) => { location.hash = p; };
const stateOf = (r) => r.params.get("state") || UI.dev;

/* ───── Shell ───── */
function shell(r, body) {
  const p = r.parts[0] || "home";
  const cur = (k) => (p === k ? 'aria-current="page"' : "");
  const flow = p === "book";
  const admin = p === "admin" || p === "platform" || p === "profile";
  document.documentElement.classList.toggle("flow", flow);
  document.documentElement.classList.toggle("is-admin", admin);
  document.documentElement.classList.toggle("adm-h", admin && ADM_LAYOUT === "top");
  applyBrand(admin ? ADMIN_THEME.hex : CO.color);
  if (admin) return `<main id="app" class="page" tabindex="-1">${body}</main>${dev()}`;
  const c = C();
  return `
  <header class="hdr"><div class="wrap in">
    <a class="logo" href="#/">${logoMark(c, 44)}<span><b dir="ltr">${esc(c.nameEn)}</b>${c.nameAr && LANG !== "en" ? `<small>${esc(c.nameAr)}</small>` : ""}</span></a>
    <nav class="nav" aria-label="التنقل الرئيسي">
      <a href="#/" ${cur("home")}>الرئيسية</a><a href="#/services" ${cur("services") || cur("service")}>الخدمات</a><a href="#/gallery" ${cur("gallery")}>معرض الأعمال</a><a href="#/works" ${cur("works")}>سابقة الأعمال</a><a href="#/consult" ${cur("consult")}>استشارة</a><a href="#/bookings" ${cur("bookings")}>حجوزاتي</a>
    </nav>
    <div class="acc"><a class="btn sm" href="#/book/1">${ic("calendar-check")}احجز جلستك الآن</a><button class="btn sm ghost lang" data-a="lang" aria-label="${LANG === 'en' ? 'العربية' : 'English'}">${ic("language")}${LANG === "en" ? "عربي" : "EN"}</button>${SESSION ? `<a class="avatar" href="${SESSION.role === "super" ? "#/platform" : SESSION.role === "user" ? "#/bookings" : "#/admin"}" aria-label="حسابي">${esc((SESSION.name || "أ")[0])}</a><button class="btn sm ghost" data-auth="logout" aria-label="تسجيل الخروج">${ic("right-from-bracket")}</button>` : `<a class="btn sm sec" href="#/login">${ic("right-to-bracket")}دخول</a>`}</div>
  </div></header>
  <main id="app" class="page" tabindex="-1">${body}</main>
  ${flow ? "" : footer()}
  <nav class="tabbar" aria-label="التنقل">
    <a href="#/" ${cur("home")}>${ic("house")}<span>الرئيسية</span></a>
    <a href="#/services" ${cur("services") || cur("service")}>${ic("list")}<span>الخدمات</span></a>
    <a class="cta" href="#/book/1"><span class="pill">${ic("calendar-plus")}<span>احجز</span></span></a>
    <a href="#/bookings" ${cur("bookings")}>${ic("clipboard-list")}<span>حجوزاتي</span></a>
  </nav>
  ${dev()}`;
}
function dev() {
  const st = (v, l) => `<button data-a="dev" data-v="${v}" aria-pressed="${UI.dev === v}">${l}</button>`;
  return `<div class="dev ${UI.devOpen ? "open" : ""}"><button data-a="devtoggle" aria-label="حالات العرض">${ic("sliders")}</button>
  <div class="pop"><b>حالة الشاشة (للعرض فقط)</b>${st("ok", "عادي")}${st("loading", "تحميل")}${st("empty", "فارغ")}${st("error", "خطأ")}
  <b style="margin-top:8px">عند التأكيد</b><button data-a="conflict" aria-pressed="${UI.conflict}">${UI.conflict ? "الموعد يتحجز قبلي: مفعّل" : "الموعد يتحجز قبلي: متوقف"}</button></div></div>`;
}

/* ───── مكوّنات ───── */
function footer(c = C()) {
  const b = primary();
  const soc = { facebook: ["facebook-f", "فيسبوك"], tiktok: ["tiktok", "تيك توك"], instagram: ["instagram", "إنستجرام"], youtube: ["youtube", "يوتيوب"], x: ["x-twitter", "إكس"] };
  const tag = ct(c, "footerTag") || "حجامة تريّحك، وتعافٍ يرجّعك لحركتك";
  const cats = Object.entries(CAT).map(([k]) => [k, cn(k), SERVICES.filter((s) => s.cat === k).length]).filter((x) => x[2]);
  return `<footer class="site-foot"><div class="wrap">
    <div class="fgrid">
    <div class="fbrand"><a class="logo" href="#/">${logoMark(c, 52)}<span><b dir="ltr">${esc(c.nameEn)}</b></span></a>
      <p class="ftag">${esc(tag)}</p><p class="fabout">${esc(ct(c, "footerAbout"))}</p>
      <div class="row fcta"><a class="btn sm" href="#/book/1">${ic("calendar-check")}احجز جلستك</a>${c.whatsapp ? `<a class="btn sm sec" href="${waUrl(c.whatsapp)}" target="_blank" rel="noopener">${ic("comments")}كلمنا واتساب</a>` : ""}</div></div>
    <nav class="fcol" aria-label="الخدمات"><h4>الخدمات</h4><ul>${cats.map(([k, l, n]) => `<li><a href="#/services?cat=${k}"><span>${l}</span><em>${num(n)}</em></a></li>`).join("")}<li><a href="#/services"><span>كل الخدمات</span><em>${num(SERVICES.length)}</em></a></li></ul></nav>
    <nav class="fcol" aria-label="روابط مهمة"><h4>روابط مهمة</h4><ul><li><a href="#/about">من نحن</a></li><li><a href="#/gallery">معرض الأعمال</a></li><li><a href="#/works">سابقة الأعمال</a></li><li><a href="#/consult">استشارة</a></li><li><a href="https://higamaplatform.com/hijama_guide" target="_blank" rel="noopener">دليل الحجامة</a></li></ul></nav>
    <div class="fcol"><h4>تواصل معنا</h4><ul>
      ${c.phone ? `<li><a href="${telUrl(c.phone)}"><i class="fa-solid fa-phone"></i><span dir="ltr">${esc(c.phone)}</span></a></li>` : ""}
      ${b ? `<li><a href="${esc(b.mapsUrl || `https://www.google.com/maps?q=${b.lat},${b.lng}`)}" target="_blank" rel="noopener"><i class="fa-solid fa-map-location-dot"></i><span>الموقع على الخريطة</span></a></li>` : ""}
      ${b && b.address ? `<li class="fadr"><i class="fa-solid fa-location-dot"></i><span>${esc(b.address)}</span></li>` : ""}
    </ul><div class="socials">${c.whatsapp ? `<a href="${waUrl(c.whatsapp)}" aria-label="واتساب" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i></a>` : ""}${c.social.map((x) => `<a href="${esc(x.url)}" aria-label="${(soc[x.k] || ["link", x.k])[1]}" target="_blank" rel="noopener"><i class="fa-brands fa-${(soc[x.k] || ["link"])[0]}"></i></a>`).join("")}</div></div>
  </div></div><div class="wrap fcopy"><span>جميع الحقوق محفوظة © ٢٠٢٦ · ${esc(c.nameEn)}</span><a href="#/admin">لوحة الإدارة</a></div></footer>`;
}
const fmtHM = (t) => { const [h, m] = t.split(":").map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString(LOC, { hour: "numeric", minute: "2-digit" }); };
function hoursBlock(c = C()) {
  if (!c.hours) return "";
  return `<ul class="hours">${DAYN.map((d, i) => { const h = c.hours[i]; return `<li><span>${d}</span><b>${h && h.open ? `${fmtHM(h.from)} - ${fmtHM(h.to)}` : '<span class="muted">إجازة</span>'}</b></li>`; }).join("")}</ul>`;
}
function mapEmbed(b, h = 260) {
  if (!b) return "";
  const d = 0.006;
  return `<iframe class="mapf" title="الموقع على الخريطة" style="height:${h}px" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${b.lng - d}%2C${b.lat - d}%2C${+b.lng + d}%2C${+b.lat + d}&layer=mapnik&marker=${b.lat}%2C${b.lng}"></iframe>`;
}
function contactBlock(c = C()) {
  const b = primary(), maps = b ? b.mapsUrl || `https://www.google.com/maps?q=${b.lat},${b.lng}` : "";
  const tile = (icon, label, value, href, cls = "", ext = false) => `<a class="ct ${cls}" href="${href}"${ext ? ' target="_blank" rel="noopener"' : ""}><span class="cti">${icon}</span><span class="ctt"><small>${label}</small><b${/^[+\d\s]+$/.test(value) ? ' dir="ltr"' : ""}>${value}</b></span><span class="cta">${ic("chevron-left")}</span></a>`;
  return `<section class="sect" id="contact"><div class="sh"><div><h2>تواصل معنا</h2><p class="muted">كلمنا أو ابعتلنا واتساب وهنرد عليك بسرعة</p></div></div><div class="cwrap">
    <div class="card cinfo"><div class="ctl">
      ${c.phone ? tile(ic("phone"), "اتصل بينا", esc(c.phone), telUrl(c.phone)) : ""}
      ${c.whatsapp ? tile('<i class="fa-brands fa-whatsapp" aria-hidden="true"></i>', "واتساب", "ابعتلنا رسالة", waUrl(c.whatsapp), "wa", true) : ""}
      ${tile(ic("calendar-check"), "احجز أونلاين", "اختار الخدمة والميعاد", "#/book/1", "bk")}
      ${b && b.address ? `<div class="ct static"><span class="cti">${ic("location-dot")}</span><span class="ctt"><small>العنوان</small><b>${esc(b.address)}</b></span></div>` : ""}
      ${c.hours ? `<div class="ct static hrs"><span class="cti">${ic("clock")}</span><span class="ctt"><small>مواعيد العمل</small>${hoursBlock(c)}</span></div>` : ""}
      ${c.branches.length > 1 ? `<div class="ct static"><span class="cti">${ic("code-branch")}</span><span class="ctt"><small>${num(c.branches.length)} فروع</small><b>${c.branches.map((x) => esc(x.name)).join("، ")}</b></span></div>` : ""}</div></div>
    <div class="card cmap">${mapEmbed(b, 320)}${b ? `<a class="btn sm cmap-btn" href="${esc(maps)}" target="_blank" rel="noopener">${ic("map-location-dot")}افتح في خرائط جوجل</a>` : ""}</div></div></section>`;
}
const skCards = (n = 3) => Array.from({ length: n }, () => `<div class="card"><div class="sk" style="height:22px;width:55%"></div><div class="sk" style="height:14px;width:35%;margin-top:12px"></div><div class="sk" style="height:42px;width:100%;margin-top:16px"></div></div>`).join("");
const stateBox = (kind, icon, title, text, btn) => `<div class="state ${kind}" role="${kind === "err" ? "alert" : "status"}"><div class="big">${ic(icon)}</div><h3>${title}</h3><p>${text}</p>${btn || ""}</div>`;
function svcCard(s) {
  return `<article class="card svc"><div class="svc-top"><div class="simgw">${svcImg(s, 64)}</div><div class="svc-id"><h3><a href="#/service/${s.id}">${esc(sn(s))}</a></h3>
  <div class="meta"><span class="tag mute">${cn(s.cat)}</span><span>${ic("clock")} ${num(s.dur)} دقيقة</span></div></div></div>
  <p class="muted clamp svc-d">${esc(sd(s).split("\n")[0])}</p>
  <div class="svc-foot"><span class="price">${money(s.price)}</span><div class="row"><a class="btn sm ghost" href="#/service/${s.id}">التفاصيل</a><a class="btn sm" href="#/book/2?s=${s.id}">احجز الآن</a></div></div></article>`;
}

/* ───── الصفحات ───── */
function home() {
  const n = nextAvail(), c = C();
  return `<div class="wrap"><section class="hero"><div>
    <div class="eyebrow">${esc(ct(c, "tagline"))}</div>
    <h1>جلسات حجامة احترافية بأيدي خبراء معتمدين</h1>
    <p class="lead">احجز جلستك في دقيقة واحدة.</p>
    ${n ? `<a class="next-slot" href="#/book/1"><span class="ic">${ic("bolt")}</span><span><small>أقرب موعد متاح</small><b>${rel(n.key)} · ${fmtTime(n.h)}</b></span><span style="margin-inline-start:auto" class="muted">${ic("chevron-left")}</span></a>` : ""}
    <div class="row"><a class="btn" href="#/book/1">${ic("calendar-check")}احجز جلستك الآن</a>${c.phone ? `<a class="btn sec" href="${telUrl(c.phone)}">${ic("phone")}تواصل معنا</a>` : ""}</div>
  </div>${CO_ID === "er" ? `<div class="hero-photo"><div class="hp-arch"><img src="assets/team-photo.webp" alt="أخصائي مركز الشراوي ريكفري" width="615" height="1100" fetchpriority="high"></div><img class="hp-logo" src="assets/logo-er.webp" alt="" width="120" height="120"></div>` : `<div class="hero-photo"><div class="hp-arch hp-brand">${logoMark(c, 150)}<b dir="ltr">${esc(c.nameEn)}</b></div></div>`}</section>
  <section class="sect" id="services"><div class="sh"><div><h2>خدماتنا</h2><p class="muted">اختر جلستك واحجز في دقيقة</p></div><a class="btn sm ghost" href="#/services">كل الخدمات (${num(SERVICES.length)}) ${ic("chevron-left")}</a></div>
    ${GAL.carH(SERVICES.slice(0, 4).map(svcCard).join(""), Math.min(4, SERVICES.length), "", "margin-top:14px", "grid c2", "الخدمات")}</section>
  <section class="sect"><div class="card about-card"><div><h2>من نحن</h2><p class="muted" style="font-size:17px;margin:6px 0 14px">${esc(ct(c, "about"))}</p><a class="btn sm sec" href="#/about">اعرف أكثر</a></div>
    <ul class="vals">${ABOUT_STATIC.values.map((v) => `<li>${ic("check")}${v}</li>`).join("")}</ul></div></section>
  ${GAL.teaser()}
  ${WORKS.teaser()}
  <section class="sect"><div class="card consult"><div><span class="tag ok">متاح الآن</span><h3 style="font-size:26px;margin:8px 0 4px">استشارة متخصصة</h3><p class="muted">تحدث مع أحد متخصصينا واحصل على رد مباشر خلال وقت قصير</p></div><a class="btn" href="#/consult">${ic("comments")}ابدأ استشارة</a></div></section>
  ${contactBlock(c)}
  <section class="sect"><div class="card" style="background:var(--accent);color:var(--on-accent);text-align:center;padding:36px 20px"><h2 style="margin-bottom:6px">جاهز تبدأ رحلة الاستشفاء؟</h2><p style="opacity:.9;margin-bottom:18px">احجز جلستك الأولى اليوم وفريقنا جاهز لاستقبالك.</p><div class="row" style="justify-content:center"><a class="btn" style="background:var(--surface);color:var(--accent)" href="#/book/1">احجز الآن</a>${c.phone ? `<a class="btn ghost" style="color:var(--on-accent);border:1.5px solid currentColor" href="${telUrl(c.phone)}">${ic("phone")}تواصل معنا</a>` : ""}</div></div></section></div>`;
}
function about() {
  const c = C();
  const card = (t, body) => `<div class="card" style="border-inline-start:5px solid var(--accent)"><h2 style="font-size:24px;margin-bottom:6px">${t}</h2>${body}</div>`;
  const er = CO_ID === "er";
  return `<div class="narrow"><div class="page-h"><h1>مرحباً بكم في <span dir="ltr" style="color:var(--accent)">${esc(c.nameEn)}</span></h1><p class="muted" style="font-size:18px">${er ? ABOUT_STATIC.intro : esc(ct(c, "tagline"))}</p></div><div class="stack">
  <div class="card ${er ? "team-card" : ""}">${er ? `<div class="tp"><img src="assets/team-photo.webp" alt="أخصائي مركز الشراوي ريكفري" width="615" height="1100" loading="lazy"></div>` : ""}<div><h2 style="font-size:24px;margin-bottom:6px">من نحن</h2><p class="muted">${esc(ct(c, "about"))}</p></div></div>${er ? card("رسالتنا", `<p class="muted">${ABOUT_STATIC.mission}</p>`) + card("قيمنا", `<ul class="list-i">${ABOUT_STATIC.values.map((v) => `<li>${ic("check")}<span>${v}</span></li>`).join("")}</ul>`) : ""}</div></div>`;
}
function consult() {
  return `<div class="narrow"><div class="page-h"><span class="tag ok">متاح الآن</span><h1>استشارة متخصصة</h1><p class="muted">تحدث مع أحد متخصصينا واحصل على رد مباشر خلال وقت قصير</p></div>
  ${stateBox("", "comments", "نموذج الاستشارة", "شاشة الاستشارة (صوت، نص، فيديو) خارج نطاق هذا النموذج وهتتصمم في مرحلة لاحقة.", `<a class="btn" href="#/">رجوع للرئيسية</a>`)}</div>`;
}

function services(r) {
  { const k = r.params.get("cat"); if (k && CAT[k]) UI.filter = k; }
  const st = stateOf(r);
  let body;
  if (st === "loading" || (st === "ok" && !UI.loaded.svc)) {
    body = `<div class="grid c2">${skCards(4)}</div>`;
    if (st === "ok") setTimeout(() => { UI.loaded.svc = true; render(); }, 600);
  } else if (st === "error") body = stateBox("err", "wifi", "تعذر تحميل الخدمات", "اتأكد من اتصالك بالإنترنت وجرّب تاني.", `<button class="btn" data-a="dev" data-v="ok">${ic("rotate-right")}إعادة المحاولة</button>`);
  else if (st === "empty") body = stateBox("", "box-open", "لا توجد خدمات متاحة حالياً", "بنجهز خدمات جديدة. تقدر تتواصل معانا مباشرة.", C().phone ? `<a class="btn sec" href="${telUrl(C().phone)}">${ic("phone")}تواصل معنا</a>` : "");
  else {
    const all = SERVICES.filter((s) => UI.filter === "all" || s.cat === UI.filter), pages = Math.max(1, Math.ceil(all.length / SVA.PAGE)); if (UI.page > pages) UI.page = pages;
    const list = all.slice((UI.page - 1) * SVA.PAGE, UI.page * SVA.PAGE);
    body = `<div class="filters" role="group" aria-label="تصفية الخدمات">${[["all", "الكل"], ...Object.keys(CAT).map((k) => [k, cn(k)])].map(([v, l]) => `<button class="fbtn" data-a="filter" data-v="${v}" aria-pressed="${UI.filter === v}">${l}</button>`).join("")}</div>
    ${GAL.carH(list.map(svcCard).join(""), list.length, "sgc all", "", "grid c2 sg", "الخدمات")}${SVA.pager(UI.page, all.length, "data-spg")}`;
  }
  return `<div class="wrap"><div class="page-h"><h1>خدماتنا</h1><p class="muted">اختر جلستك واحجز في دقيقة</p></div>${body}</div>`;
}

function detail(r) {
  const s = SERVICES.find((x) => x.id === +r.parts[1]);
  if (!s) return `<div class="wrap">${stateBox("err", "circle-question", "الخدمة غير موجودة", "ممكن تكون اتشالت أو الرابط غلط.", `<a class="btn" href="#/services">كل الخدمات</a>`)}</div>`;
  return `<div class="narrow"><a class="back" href="#/services">${ic("arrow-right")} الخدمات</a>
  <div class="dhead">${svcImg(s, 120)}<div style="min-width:0"><h1 style="font-size:30px">${esc(sn(s))}</h1><div class="row" style="gap:12px;margin-top:6px"><span class="muted">${ic("clock")} ${num(s.dur)} دقيقة</span><span class="tag mute">${cn(s.cat)}</span></div></div></div>
  <div class="card" style="margin-top:16px"><p style="font-size:17px;white-space:pre-line">${esc(sd(s))}</p></div>
  <div class="notice" style="margin-top:14px">${ic("triangle-exclamation")}<span>لو بتاخد دواء سيولة للدم، هتسأل عنه في الحجز عشان نظبط الجلسة بأمان.</span></div>
  <div style="height:90px"></div></div>
  <div class="sticky-act"><div class="in"><div class="sum"><span class="muted">السعر</span><b>${money(s.price)}</b></div><a class="btn" href="#/book/2?s=${s.id}">احجز هذه الجلسة ${ic("arrow-left")}</a></div></div>`;
}

/* ── الحجز ── */
const stepHead = (n, title) => `<div class="steps"><div class="top"><a class="back" href="${n === 1 ? "#/services" : "#/book/" + (n - 1)}" >${ic("arrow-right")} ${n === 1 ? "إلغاء" : "رجوع"}</a><span class="stepno"><span>الخطوة ${num(n)} من ٣</span><span class="ring" style="--p:${Math.round(n/3*100)}%"><b>${num(n)}</b></span></span></div><div class="bar" role="progressbar" aria-valuemin="1" aria-valuemax="3" aria-valuenow="${n}">${[1, 2, 3].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</div></div><h1 class="bh">${title}</h1>`;
const sticky = (sum, label, a, disabled = false, extra = "") => `<div class="sticky-act"><div class="in"><div class="sum">${sum}</div><button class="btn" data-a="${a}" ${disabled ? 'aria-disabled="true"' : ""}>${label}</button></div></div>`;

function book1() {
  const opts = (cat) => `<h3 style="font-size:17px;font-family:var(--font-body);color:var(--text-muted);margin:18px 0 8px">${cn(cat)}</h3><div class="stack" role="radiogroup" aria-label="${cn(cat)}">${SERVICES.filter((s) => s.cat === cat).map((s) => `<button class="opt" role="radio" aria-checked="${S.bk.sid === s.id}" data-a="pick-svc" data-v="${s.id}"><span class="rd">${ic("check")}</span>${svcImg(s, 44)}<span class="t"><b>${esc(sn(s))}</b><small>${num(s.dur)} دقيقة · ${money(s.price)}</small></span></button>`).join("")}</div>`;
  const s = svc(S.bk.sid);
  return `<div class="narrow">${stepHead(1, "اختر الخدمة")}${Object.keys(CAT).map(opts).join("")}<div style="height:100px"></div></div>
  ${sticky(s ? `<b>${esc(sn(s))}</b><span class="muted">${money(s.price)}</span>` : `<span class="muted">اختر خدمة للمتابعة</span>`, `التالي ${ic("arrow-left")}`, "to2", !s)}`;
}

function book2(r) {
  const s = svc(S.bk.sid);
  if (!s) { go("/book/1"); return ""; }
  const st = stateOf(r);
  if (!S.bk.date) { const n = nextAvail(); if (n) { S.bk.date = n.key; S.bk.h = n.h; S.bk.auto = true; save(); } }
  const di = DAYS.findIndex((d) => d.key === S.bk.date);
  const day = DAYS[di] || DAYS[0];
  const a = avail(day);
  const dayBtns = DAYS.map((d) => { const x = avail(d); const dis = x.closed || x.full; return `<button class="day" data-a="pick-day" data-v="${d.key}" aria-pressed="${d.key === S.bk.date}" ${dis ? "disabled" : ""} aria-label="${fmtLong(d.key)}${x.closed ? " إجازة" : x.full ? " ممتلئ" : ""}"><small>${d.d.toLocaleDateString(LOC, { weekday: "short" })}</small><b>${num(d.d.getDate())}</b>${x.closed ? '<span class="st muted">إجازة</span>' : x.full ? '<span class="st">ممتلئ</span>' : ""}</button>`; }).join("");
  let slots;
  if (st === "loading") slots = `<div class="slots" style="margin-top:16px">${Array.from({ length: 9 }, () => '<div class="sk" style="height:48px"></div>').join("")}</div>`;
  else if (st === "error") slots = stateBox("err", "wifi", "تعذر تحميل المواعيد", "جرّب تاني وهنجيب المواعيد.", `<button class="btn" data-a="dev" data-v="ok">${ic("rotate-right")}إعادة المحاولة</button>`);
  else if (st === "empty" || !a.free.length) { const n = nextAvail(); slots = stateBox("", "calendar-xmark", "لا توجد مواعيد في هذا اليوم", "اختر يوماً آخر من الشريط فوق.", n ? `<button class="btn sec" data-a="pick-day" data-v="${n.key}">أقرب يوم متاح: ${rel(n.key)}</button>` : ""); }
  else {
    const first = a.free[0].h;
    slots = ["morning", "noon", "evening"].map((p) => { const l = a.list.filter((x) => per(x.h) === p); if (!l.length) return ""; return `<div class="per"><h3>${ic(PER[p][0])} ${PER[p][1]}</h3><div class="slots">${l.map((x) => `<button class="slot" data-a="pick-slot" data-v="${x.h}" aria-pressed="${S.bk.h === x.h}" ${x.booked ? "disabled" : ""} aria-label="${fmtTime(x.h)}${x.booked ? " محجوز" : ""}">${fmtTime(x.h)}${x.h === first && !x.booked ? `<span class="best">الأقرب</span>` : ""}</button>`).join("")}</div></div>`; }).join("") +
      `<div class="legend"><span><i></i>متاح</span><span class="a"><i></i>محدد</span><span class="b"><i></i>محجوز</span></div>`;
  }
  const ok = st === "ok" && S.bk.h != null && a.free.some((x) => x.h === S.bk.h);
  const note = UI.notice ? `<div class="notice err" role="alert" style="margin-top:12px">${ic("circle-exclamation")}<span>${UI.notice}</span></div>` : S.bk.auto && ok ? `<div class="notice ok" style="margin-top:12px">${ic("wand-magic-sparkles")}<span>اخترنا لك أقرب موعد متاح. تقدر تغيّره.</span></div>` : "";
  return `<div class="narrow">${stepHead(2, "حدد الموعد")}
  <div class="card row" style="padding:12px 16px;flex-wrap:nowrap">${svcImg(s, 44)}<div style="flex:1;min-width:0"><b>${esc(sn(s))}</b><div class="muted" style="font-size:14px">${num(s.dur)} دقيقة · ${money(s.price)}</div></div><a class="btn sm ghost" href="#/book/1">تغيير</a></div>
  ${note}
  <div class="days" style="margin-top:14px" role="group" aria-label="اختر اليوم">${dayBtns}</div>
  ${slots}<div style="height:100px"></div></div>
  ${sticky(ok ? `<b>${rel(S.bk.date)} · ${fmtTime(S.bk.h)}</b><span class="muted">${esc(sn(s))}</span>` : `<span class="muted">اختر وقتاً متاحاً للمتابعة</span>`, `التالي ${ic("arrow-left")}`, "to3", !ok)}`;
}

function book3() {
  const s = svc(S.bk.sid);
  if (!s) { go("/book/1"); return ""; }
  if (S.bk.h == null) { go("/book/2"); return ""; }
  const f = S.bk.f, E = UI.errors || {};
  const rehab = false; /* الموقع الحالي بيحدد "تأهيل" بكلمات في اسم الخدمة، ولا واحدة من الخدمات الحقيقية بتطابقها */
  const chips = (key, arr, exclusive) => `<div class="chips">${arr.map((x) => `<button type="button" class="cb" data-a="chip" data-k="${key}" data-v="${x}" aria-pressed="${(f[key] || []).includes(x)}">${x}</button>`).join("")}</div>`;
  const seg = (key, arr) => `<div class="seg" role="radiogroup">${arr.map(([v, l]) => `<button type="button" role="radio" aria-checked="${f[key] === v}" data-a="seg" data-k="${key}" data-v="${v}">${l}</button>`).join("")}</div>`;
  const errList = Object.values(E);
  return `<div class="narrow">${stepHead(3, "بياناتك والتأكيد")}
  <div class="card"><div class="sumline"><span>الخدمة</span><b>${esc(sn(s))} <a class="muted" href="#/book/1" style="font-weight:400;font-size:13px">(تغيير)</a></b></div>
  <div class="sumline"><span>الموعد</span><b>${rel(S.bk.date)} · ${fmtTime(S.bk.h)} <a class="muted" href="#/book/2" style="font-weight:400;font-size:13px">(تغيير)</a></b></div>
  ${SESSION ? `<div class="sumline"><span>باسم</span><b>${esc(SESSION.name)} · <span dir="ltr">${esc(SESSION.phone || SESSION.email)}</span></b></div></div>` : `</div>
  <div class="card" style="margin-top:12px"><h3 style="margin:0 0 4px">بياناتك</h3><p class="muted" style="margin:0 0 12px;font-size:14px">اكتب اسمك ورقم موبايلك، أو <a href="#/login?next=/book/3">سجّل دخول</a> / <a href="#/signup?next=/book/3">أنشئ حساب بالإيميل</a>.</p>
  <div class="fld ${E.gname ? "bad" : ""}" id="f-gname"><label for="gn">الاسم <span class="req">*</span></label><input id="gn" class="inp" autocomplete="name" data-a="inp" data-k="gname" maxlength="60" value="${esc(S.bk.f.gname || "")}"><div class="msg">${E.gname ? ic("circle-exclamation") + E.gname : ""}</div></div>
  <div class="fld ${E.gphone ? "bad" : ""}" id="f-gphone"><label for="gp">رقم الموبايل <span class="req">*</span></label><input id="gp" class="inp" dir="ltr" inputmode="tel" autocomplete="tel" data-a="inp" data-k="gphone" maxlength="16" placeholder="01XXXXXXXXX" value="${esc(S.bk.f.gphone || "")}"><div class="msg">${E.gphone ? ic("circle-exclamation") + E.gphone : ""}</div></div></div>`}
  ${errList.length > 1 ? `<div class="notice err errsum" role="alert" tabindex="-1" id="errsum">${ic("circle-exclamation")}<span><b>محتاجين نكمل حاجتين:</b><br>${errList.join("<br>")}</span></div>` : ""}
  <div class="fld ${E.gender ? "bad" : ""}" id="f-gender"><span class="flbl">الجنس <span class="req">*</span></span>${seg("gender", [["m", "ذكر"], ["f", "أنثى"]])}<div class="msg">${ic("circle-exclamation")}${E.gender || ""}</div></div>
  ${rehab ? `<div class="fld ${E.timing ? "bad" : ""}" id="f-timing"><span class="flbl">التأهيل <span class="req">*</span></span>${seg("timing", [["before", "قبل العملية"], ["after", "بعد العملية"]])}${f.timing ? `<div class="muted" style="font-size:14px;margin-top:6px">${f.timing === "before" ? "يهدف لتقوية العضلات وتحسين الحركة قبل الجراحة." : "يهدف للتعافي السريع واستعادة الوظيفة بعد الجراحة."}</div>` : ""}<div class="msg">${ic("circle-exclamation")}${E.timing || ""}</div></div>` : ""}
  <div class="fld"><span class="flbl">${rehab ? "موقع الإصابة" : "الشكوى الرئيسية"} <span class="opt-l">(اختياري)</span></span>${chips("complaints", COMPLAINTS[rehab ? "rehab" : "general"])}</div>
  <div class="fld"><button type="button" class="sw" role="switch" aria-checked="${!!f.thinner}" data-a="thinner"><span><b>باخد علاج سيولة للدم</b><br><span class="muted" style="font-size:14px">مثل: وارفارين، هيبارين، أسبرين بجرعة عالية</span></span><span class="knob"></span></button>
  ${f.thinner ? `<div class="notice" style="margin-top:10px">${ic("triangle-exclamation")}<span>هنراجع الدواء مع المتخصص قبل الجلسة، وممكن نحتاج رأي الطبيب المشرف.</span></div>` : ""}</div>
  <details class="more" ${f.more ? "open" : ""}><summary>${ic("notes-medical")}معلومات صحية إضافية (اختياري)${ic("chevron-down", "ch")}<span style="margin-inline-start:auto"></span></summary><div class="bd">
    <div class="fld"><span class="flbl">التاريخ المرضي</span>${chips("conditions", CONDITIONS)}</div>
    <div class="fld"><span class="flbl">مستوى الألم</span>${seg("pain", [["1", "خفيف"], ["2", "متوسط"], ["3", "شديد"]])}</div>
    <div class="fld"><label for="pp">مكان الألم</label><input id="pp" class="inp" data-a="inp" data-k="place" value="${esc(f.place || "")}" placeholder="${rehab ? "مثال: الركبة اليمنى" : "مثال: أسفل الظهر"}"></div>
    <div class="fld"><label for="nt">ملاحظات</label><textarea id="nt" class="inp" data-a="inp" data-k="notes" placeholder="أي معلومة تحب نعرفها...">${esc(f.notes || "")}</textarea></div></div></details>
  <div class="notice" style="margin-top:18px">${ic("circle-info")}<span>تأكيد الحجز بيحتاج عربون. هتلاقي طريقة التحويل بعد ما تأكد.</span></div>
  <div style="height:100px"></div></div>
  <div class="sticky-act"><div class="in"><div class="sum"><span class="muted">الإجمالي</span><b>${money(s.price)}</b></div><button class="btn" data-a="submit" ${UI.submitting ? 'aria-disabled="true"' : ""}>${UI.submitting ? `<span class="spin"></span>جارٍ الحجز...` : `تأكيد الحجز ${ic("check")}`}</button></div></div>`;
}

function done() {
  const b = S.last;
  if (!b) { go("/bookings"); return ""; }
  const s = svc(b.sid);
  const dep = Math.round(s.price * 0.3);
  const wa = encodeURIComponent(`حجزت جلسة ${s.name} يوم ${fmtLong(b.date)} الساعة ${fmtTime(b.h)}. رقم الحجز ${b.ref}`);
  return `<div class="narrow" style="text-align:center;padding-top:20px"><div class="okmark">${ic("check")}</div><h1 style="font-size:34px">تم الحجز بنجاح</h1><p class="muted">هيتواصل معاك فريقنا لتأكيد الموعد.</p>
  <div style="margin:16px 0"><span class="muted" style="display:block;font-size:14px">رقم الحجز</span><span class="ref">${b.ref}</span></div>
  <div class="card" style="text-align:start"><div class="sumline"><span>الخدمة</span><b>${esc(sn(s))}</b></div><div class="sumline"><span>التاريخ</span><b>${fmtLong(b.date)}</b></div><div class="sumline"><span>الوقت</span><b>${fmtTime(b.h)}</b></div><div class="sumline"><span>الحالة</span><b><span class="tag warn">${ic("hourglass-half")} قيد المراجعة</span></b></div></div>
  <div class="notice" style="margin-top:14px;text-align:start">${ic("wallet")}<span><b>الخطوة الجاية: العربون ${money(dep)}</b><br>حوّل على رقم المحفظة <span dir="ltr">${esc(C().whatsapp || "رقم المحفظة")}</span> خلال ٢٤ ساعة، وإلا هيتلغى الحجز تلقائياً.</span></div>
  <div class="stack" style="margin-top:22px"><a class="btn block" href="#/bookings">${ic("clipboard-list")}حجوزاتي</a><div class="row" style="justify-content:center"><a class="btn sec" href="https://wa.me/?text=${wa}" target="_blank" rel="noopener">${ic("share-nodes")}شارك</a><a class="btn ghost" href="#/book/1" data-a="reset">حجز جديد</a></div></div></div>`;
}

function bookings(r) {
  const st = stateOf(r);
  const tabs = [["up", "القادمة"], ["past", "السابقة"], ["canc", "الملغاة"]];
  let body;
  if (st === "loading" || (st === "ok" && !UI.loaded.bk)) { body = `<div class="bk">${skCards(3)}</div>`; if (st === "ok") setTimeout(() => { UI.loaded.bk = true; render(); }, 600); }
  else if (st === "error") body = stateBox("err", "wifi", "تعذر تحميل حجوزاتك", "حجوزاتك آمنة. جرّب تحميلها تاني.", `<button class="btn" data-a="dev" data-v="ok">${ic("rotate-right")}إعادة المحاولة</button>`);
  else {
    const mine = (b) => (!b.uid && !b.gphone) || (SESSION ? b.uid === SESSION.id : !!S.guestPhone && b.gphone === S.guestPhone); /* sample bookings (no owner) show to everyone */
    const all = st === "empty" ? [] : S.list.filter(mine);
    const list = all.filter((b) => (UI.tab === "up" ? ["pending", "confirmed"].includes(b.status) : UI.tab === "past" ? b.status === "done" : b.status === "canceled")).sort((a, b) => (a.date + a.h).localeCompare(b.date + b.h) * (UI.tab === "up" ? 1 : -1));
    body = list.length ? `<div class="bk">${list.map(bkCard).join("")}</div>` : stateBox("", "calendar-plus", UI.tab === "up" ? "مفيش حجوزات قادمة" : "مفيش حاجة هنا", UI.tab === "up" ? "احجز جلستك الأولى في أقل من دقيقة." : "الحجوزات هتظهر هنا.", UI.tab === "up" ? `<a class="btn" href="#/book/1">احجز الآن</a>` : "");
  }
  return `<div class="narrow"><div class="page-h"><h1>حجوزاتي</h1></div><div class="tabs" role="tablist">${tabs.map(([v, l]) => `<button role="tab" aria-selected="${UI.tab === v}" data-a="tab" data-v="${v}">${l}</button>`).join("")}</div>${body}</div>`;
}
function bkCard(b) {
  const s = svc(b.sid);
  const tag = b.status === "canceled" ? `<span class="tag danger">${ic("ban")} ملغي</span>` : b.status === "done" ? `<span class="tag mute">${ic("flag-checkered")} مكتملة</span>` : b.status === "confirmed" ? `<span class="tag ok">${ic("circle-check")} مؤكد</span>` : `<span class="tag warn">${ic("hourglass-half")} قيد المراجعة</span>`;
  const act = ["pending", "confirmed"].includes(b.status);
  return `<article class="card bk"><div class="h"><h3>${esc(sn(s))}</h3>${tag}</div>
  <div class="meta"><span>${ic("calendar-days")}${fmtLong(b.date)}</span><span>${ic("clock")}${fmtTime(b.h)}</span><span dir="ltr">${ic("tag")}${b.ref}</span></div>
  ${b.fb ? `<div class="notice fbview" style="padding:10px 14px"><span class="stars" aria-label="${b.fb.rating} من 5">${"★".repeat(b.fb.rating)}${"☆".repeat(5 - b.fb.rating)}</span>${b.fb.comment ? `<span>${esc(b.fb.comment)}</span>` : ""}</div>` : ""}
  ${act && !b.paid ? `<div class="notice" style="padding:10px 14px">${ic("wallet")}<span>بانتظار العربون عشان نأكد الموعد</span></div>` : ""}
  <div class="act">${act ? `<button class="btn sm sec" data-a="resched" data-v="${b.ref}">${ic("pen")}تعديل الموعد</button><button class="btn sm ghost" data-a="cancel" data-v="${b.ref}">${ic("xmark")}إلغاء</button>` : b.status === "done" ? `<button class="btn sm sec" data-a="fb" data-v="${b.ref}">${ic("star")}${b.fb ? "تعديل تقييمك" : "قيّم الجلسة"}</button>${s === GONE ? "" : `<a class="btn sm sec" href="#/book/2?s=${b.sid}">${ic("rotate-right")}احجز تاني</a>`}` : ""}</div></article>`;
}

/* ───── Render ───── */
function render() {
  const r = route();
  const gated = AUTH.gate(r);
  if (gated !== null) { if (gated) { document.documentElement.classList.add("is-admin", "flow"); applyBrand(ADMIN_THEME.hex); $("#shell").innerHTML = gated; AUTH.after(); } return; }
  document.documentElement.classList.remove("flow");
  setTimeout(() => { const ph = document.querySelector("#shell .page-h, #app .page-h"); if (ph && !ph.querySelector(".back-btn") && !location.hash.replace(/^#\/?/, "").match(/^(\?.*)?$/)) ph.insertAdjacentHTML("afterbegin", AUTH.backBtn("#/")); }, 0);
  const p = r.parts[0] || "home";
  if (r.params.get("s")) { const id = +r.params.get("s"); if (SERVICES.some((x) => x.id === id) && S.bk.sid !== id) { S.bk = { sid: id, date: null, h: null, auto: false, f: S.bk.f }; save(); } }
  let body;
  if (p === "home") body = home();
  else if (p === "services") body = services(r);
  else if (p === "service") body = detail(r);
  else if (p === "book") { const n = r.parts[1] || "1"; if (n !== "3") UI.errors = null; if (n === "1" && r.params.get("s")) { go("/book/2"); return; } body = n === "2" ? book2(r) : n === "3" ? book3() : book1(); if (n === "2" && r.params.get("s") && false) {} }
  else if (p === "done") body = done();
  else if (p === "about") body = about();
  else if (p === "consult") body = consult();
  else if (p === "gallery") body = GAL.publicPage(r);
  else if (p === "works") body = WORKS.publicPage(r);
  else if (p === "admin") { if (r.parts[1] === "companies") { go("/platform/centers"); return; } body = ADMIN.render(r); }
  else if (p === "platform") body = PLAT.platformPage(r);
  else if (p === "profile") body = PLAT.profilePage(r);
  else if (p === "bookings") body = bookings(r);
  else body = `<div class="wrap">${stateBox("err", "circle-question", "الصفحة غير موجودة", "", `<a class="btn" href="#/">الرئيسية</a>`)}</div>`;
  const y = window.scrollY, active = document.activeElement?.dataset?.a;
  $("#shell").innerHTML = shell(r, body);
  if (UI.keep) { window.scrollTo(0, y); UI.keep = false; }
  if (p === "admin") ADMIN.after();
}
let lastHash = null;
window.addEventListener("hashchange", () => { UI.notice = UI.notice && route().parts[1] === "2" ? UI.notice : null; render(); if (lastHash !== location.hash) window.scrollTo(0, 0); lastHash = location.hash; });

/* ───── الأحداث ───── */
function toast(msg, kind = "ok") {
  const t = document.createElement("div"); t.className = `toast ${kind}`; t.innerHTML = `${ic(kind === "ok" ? "circle-check" : "circle-exclamation")}<span>${msg}</span>`;
  $("#toasts").append(t); setTimeout(() => t.remove(), 3600);
}
function sheet(html) { $("#overlay").innerHTML = `<div class="ovl" data-a="closesheet"><div class="sheet" role="dialog" aria-modal="true" data-stop>${html}</div></div>`; $("#overlay .btn")?.focus(); }
const closeSheet = () => ($("#overlay").innerHTML = "");

function validate() {
  const s = svc(S.bk.sid), f = S.bk.f, e = {};
  if (!SESSION) {
    if ((f.gname || "").trim().length < 2) e.gname = "اكتب اسمك";
    if (!PHONE_RE.test(normPhone(f.gphone))) e.gphone = "اكتب رقم موبايل مصري صحيح (مثال: 01012345678)";
  }
  if (!f.gender) e.gender = "اختر الجنس (ذكر / أنثى)";
  if (false && !f.timing) e.timing = "حدد: قبل العملية أم بعدها";
  return e;
}
document.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-a]"); if (!el) return;
  if (el.dataset.a === "closesheet" && ev.target.closest("[data-stop]")) return;
  const a = el.dataset.a, v = el.dataset.v, f = S.bk.f;
  const keep = () => { UI.keep = true; };
  switch (a) {
    case "devtoggle": UI.devOpen = !UI.devOpen; render(); break;
    case "dev": UI.dev = v; UI.devOpen = false; if (location.hash.includes("state=")) location.hash = location.hash.replace(/[?&]state=[^&]*/, ""); render(); break;
    case "conflict": UI.conflict = !UI.conflict; keep(); render(); break;
    case "filter": UI.filter = v; UI.page = 1; keep(); render(); break;
    case "tab": UI.tab = v; keep(); render(); break;
    case "pick-svc": S.bk.sid = +v; S.bk.date = null; S.bk.h = null; save(); keep(); render(); break;
    case "to2": if (S.bk.sid) go("/book/2"); break;
    case "pick-day": S.bk.date = v; { const d = DAYS.find((x) => x.key === v); const x = avail(d); S.bk.h = x.free[0]?.h ?? null; S.bk.auto = false; } UI.notice = null; save(); keep(); if (UI.dev !== "ok" && !location.hash.includes("state=")) UI.dev = "ok"; render(); break;
    case "pick-slot": S.bk.h = +v; S.bk.auto = false; UI.notice = null; save(); keep(); render(); break;
    case "to3": if (S.bk.h != null) go("/book/3"); break;
    case "seg": f[el.dataset.k] = v; if (UI.errors) { delete UI.errors[el.dataset.k === "timing" ? "timing" : el.dataset.k]; } save(); keep(); render(); break;
    case "chip": { const k = el.dataset.k, arr = f[k] || []; f[k] = v === "لا يوجد" ? (arr.includes(v) ? [] : [v]) : arr.includes(v) ? arr.filter((x) => x !== v) : [...arr.filter((x) => x !== "لا يوجد"), v]; save(); keep(); render(); break; }
    case "thinner": f.thinner = !f.thinner; save(); keep(); render(); break;
    case "submit": submit(); break;
    case "cancel": { const b = S.list.find((x) => x.ref === v); sheet(`<h3>إلغاء الحجز؟</h3><p>${esc(sn(svc(b.sid)))} · ${fmtLong(b.date)} ${fmtTime(b.h)}</p><div class="row"><button class="btn danger" data-a="cancel-yes" data-v="${v}">نعم، إلغاء الحجز</button><button class="btn sec" data-a="closesheet">رجوع</button></div>`); break; }
    case "cancel-yes": S.list.find((x) => x.ref === v).status = "canceled"; save(); closeSheet(); keep(); render(); toast("تم إلغاء الحجز"); break;
    case "fb": { const b = S.list.find((x) => x.ref === v); UI.fb = { ref: v, r: b.fb ? b.fb.rating : 0 }; sheet(`<h3>قيّم جلستك</h3><p>${esc(sn(svc(b.sid)))} · ${fmtLong(b.date)}</p><div class="stars pick" role="radiogroup" aria-label="التقييم">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star ${n <= UI.fb.r ? "on" : ""}" role="radio" aria-checked="${n === UI.fb.r}" aria-label="${n}" data-a="fb-star" data-v="${n}">★</button>`).join("")}</div><textarea id="fb-txt" rows="3" maxlength="500" placeholder="رأيك في الجلسة (اختياري)">${esc(b.fb ? b.fb.comment : "")}</textarea><p class="muted" id="fb-err" style="color:var(--danger)"></p><div class="row"><button class="btn" data-a="fb-save">${ic("check")}إرسال التقييم</button><button class="btn sec" data-a="closesheet">رجوع</button></div>`); break; }
    case "fb-star": UI.fb.r = +v; document.querySelectorAll(".star.pick, .stars.pick .star").forEach((el) => { const n = +el.dataset.v; el.classList.toggle("on", n <= UI.fb.r); el.setAttribute("aria-checked", n === UI.fb.r); }); break;
    case "fb-save": { if (!UI.fb || !UI.fb.r) { const e = $("#fb-err"); if (e) e.textContent = "اختار عدد النجوم الأول"; break; } const b = S.list.find((x) => x.ref === UI.fb.ref); b.fb = { rating: UI.fb.r, comment: ($("#fb-txt").value || "").trim().slice(0, 500), at: Date.now() }; save(); closeSheet(); render(); toast("شكراً على تقييمك"); break; }
    case "closesheet": closeSheet(); break;
    case "lang": localStorage.setItem("er-lang", LANG === "en" ? "ar" : "en"); location.reload(); break;
    case "resched": { const b = S.list.find((x) => x.ref === v); S.bk = { sid: b.sid, date: null, h: null, auto: false, f: S.bk.f }; save(); go("/book/2"); break; }
    case "reset": S.bk = { sid: null, date: null, h: null, auto: false, f: {} }; save(); break;
  }
});
document.addEventListener("input", (ev) => { const el = ev.target.closest('[data-a="inp"]'); if (el) { S.bk.f[el.dataset.k] = el.value; save(); } });
document.addEventListener("toggle", (ev) => { if (ev.target.matches("details.more")) S.bk.f.more = ev.target.open; }, true);
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") closeSheet(); });

function submit() {
  if (UI.submitting) return;
  const e = validate();
  if (Object.keys(e).length) {
    UI.errors = e; render();
    requestAnimationFrame(() => { const t = $("#errsum"); t?.scrollIntoView({ block: "center", behavior: "smooth" }); t?.focus({ preventScroll: true }); });
    return;
  }
  UI.errors = null; UI.submitting = true; UI.keep = true; render();
  setTimeout(() => {
    UI.submitting = false;
    if (UI.conflict) {
      S.taken.push(S.bk.date + "|" + S.bk.h); const n = nextAvail();
      S.bk.h = null; if (n && n.key === S.bk.date) S.bk.h = n.h;
      UI.notice = "الموعد ده اتحجز قبل ما تأكد. اخترنا لك أقرب بديل، راجعه واكمل.";
      UI.conflict = false; save(); go("/book/2"); render(); toast("الموعد اتحجز للتو", "err"); return;
    }
    const ref = "ER-" + Math.random().toString(36).slice(2, 8).toUpperCase();
    const w = who(); const b = { ref, sid: S.bk.sid, date: S.bk.date, h: S.bk.h, status: "pending", paid: false, by: { name: w.name, phone: w.phone, email: w.email }, co: CO_ID, uid: w.uid, gphone: w.uid ? "" : w.phone }; if (!w.uid) S.guestPhone = w.phone;
    S.list.unshift(b); S.last = b; S.taken.push(b.date + "|" + b.h);
    S.bk = { sid: null, date: null, h: null, auto: false, f: {} }; save();
    go("/done"); toast("تم إنشاء حجزك بنجاح");
  }, 1200);
}
PLAT.init({ ic, esc, num, toast, stateBox, render, logoMark });
ADMIN.init({ ic, esc, logoMark, S, UI, save, toast, sheet, closeSheet, footer, contactBlock, skCards, stateBox, render, CLINIC_DEFAULT });
SVA.init({ ic, esc, num, money, svcImg, svcCard, CAT, toast, sheet, closeSheet, stateBox, render });
document.addEventListener("click", (e) => { const p = e.target.closest("[data-spg]"); if (!p || p.disabled) return; UI.page = +p.dataset.spg; render(); document.querySelector(".sg, .car")?.scrollIntoView({ block: "start" }); });
WORKS.init({ ic, esc, num, toast, sheet, closeSheet, stateBox, render });
GAL.init({ ic, esc, num, toast, sheet, closeSheet, stateBox, render, CAT });
lastHash = location.hash;
render();
window.__proto = { S, UI, render, go };
})();

/* صورة الخدمة لو فشلت: أيقونة بدل صورة مكسورة */
document.addEventListener("error", (e) => { const t = e.target; if (t.tagName === "IMG" && t.classList.contains("simg")) { const d = document.createElement("span"); d.className = "simg-fb"; d.style.width = t.width + "px"; d.style.height = t.height + "px"; d.innerHTML = ic("spa"); t.replaceWith(d); } }, true);
