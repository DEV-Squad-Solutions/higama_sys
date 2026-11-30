/* First-run setup + sign-in for the prototype.
   SIMULATION ONLY: everything lives in this browser's localStorage, so it is not real security.
   The real version belongs in the Laravel backend (install endpoint, hashed password, locked after the first admin). */
const AUTH = (() => {
  const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I = (n) => `<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  let errs = {}, vals = {};
  const PH = /^(?:\+?20|0)?1[0125]\d{8}$/;
  const nph = (v) => String(v || "").replace(/[\s\-()]/g, "").replace(/^\+?20/, "0").replace(/^(?=1)/, "0");
  const nextOf = () => { const n = new URLSearchParams((location.hash.split("?")[1]) || "").get("next"); return n && /^\/[A-Za-z0-9\/_-]*$/.test(n) ? n : ""; };
  const qs = () => { const n = nextOf(); return n ? "?next=" + n : ""; };
  const home = (u) => { const n = nextOf(); return n ? "#" + n : u.role === "super" ? "#/platform" : u.role === "user" ? "#/" : "#/admin"; };

  async function hash(pw, salt) {
    const data = new TextEncoder().encode(salt + ":" + pw);
    if (window.crypto && crypto.subtle) {
      const b = await crypto.subtle.digest("SHA-256", data);
      return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
    }
    let h = 5381; for (const c of data) h = ((h << 5) + h + c) >>> 0; return "w" + h.toString(16); // fallback when the browser has no crypto.subtle
  }
  const newSalt = () => [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, "0")).join("");

  /* strength: 0-4 */
  function strength(pw) {
    const checks = { len: pw.length >= 8, mix: /[a-z]/.test(pw) && /[A-Z]/.test(pw), num: /\d/.test(pw), sym: /[^A-Za-z0-9]/.test(pw) };
    const score = Object.values(checks).filter(Boolean).length;
    return { checks, score, ok: checks.len && score >= 3 };
  }
  const LBL = ["ضعيفة جدًا", "ضعيفة", "مقبولة", "جيدة", "قوية"];
  const meter = (pw) => {
    const s = strength(pw), n = pw ? s.score : 0;
    return `<div class="pw-meter" data-n="${n}" aria-live="polite"><div class="bars"><i></i><i></i><i></i><i></i></div><small>${pw ? "قوة الباسورد: " + LBL[n] : "٨ حروف على الأقل، وحروف كبيرة وصغيرة، وأرقام أو رموز"}</small></div>`;
  };

  const fld = (id, label, inner, key, hint) => `<div class="fld ${errs[key] ? "bad" : ""}"><label for="${id}">${label}</label>${inner}${hint || ""}<div class="msg">${errs[key] ? I("circle-exclamation") + E(errs[key]) : ""}</div></div>`;
  const pwInput = (id, key, auto, ph) => `<div class="pw-box"><input id="${id}" class="inp" type="password" dir="ltr" autocomplete="${auto}" data-auth-in="${key}" placeholder="${ph || ""}" value="${E(vals[key] || "")}"><button type="button" class="pw-eye" data-auth="eye" data-v="${id}" aria-label="إظهار أو إخفاء الباسورد">${I("eye")}</button></div>`;
  const textInput = (id, key, type, auto, ph) => `<input id="${id}" class="inp" type="${type}" ${type === "email" ? 'dir="ltr"' : ""} autocomplete="${auto}" data-auth-in="${key}" placeholder="${ph || ""}" value="${E(vals[key] || "")}">`;

  const wrap = (inner) => `<main id="app" class="page auth-page" tabindex="-1"><div class="auth-wrap">${inner}</div></main>`;
  const head = (icon, title, sub) => `<div class="auth-head"><span class="auth-ic">${I(icon)}</span><h1>${title}</h1><p class="muted">${sub}</p></div>`;

  function setupCard() {
    return wrap(`<form class="card auth-card" data-auth-form="setup" novalidate>
      ${head("shield-halved", "إعداد المنصة لأول مرة", "اعمل حساب السوبر أدمن. الحساب ده بيتحكم في كل المراكز، ومش هتشوف الشاشة دي تاني بعد الإنشاء.")}
      ${fld("s-name", "الاسم", textInput("s-name", "name", "text", "name"), "name")}
      ${fld("s-email", "الإيميل", textInput("s-email", "email", "email", "username", "name@example.com"), "email")}
      ${fld("s-pw", "الباسورد", pwInput("s-pw", "pw", "new-password"), "pw", meter(vals.pw || ""))}
      ${fld("s-pw2", "تأكيد الباسورد", pwInput("s-pw2", "pw2", "new-password"), "pw2")}
      <button class="btn auth-btn" type="submit">${I("user-shield")}إنشاء حساب السوبر أدمن</button>
      <p class="auth-note">${I("circle-info")} نسخة تجريبية: الحساب بيتحفظ في المتصفح ده بس. النسخة الحقيقية بتتعمل على السيرفر.</p>
    </form>`);
  }
  function loginCard() {
    return `<div class="card auth-card" style="margin:24px auto">${loginInner()}</div>`;
  }
  function loginInner() {
    const lock = lockLeft();
    return `<form data-auth-form="login" novalidate>
      ${head("lock", "تسجيل الدخول", "ادخل بحسابك. النظام بيعرف لوحده لو أنت سوبر أدمن أو أدمن أو عميل.")}
      ${errs.form ? `<div class="auth-err" role="alert">${I("circle-exclamation")}${E(errs.form)}</div>` : ""}
      ${fld("l-email", "الإيميل أو رقم الموبايل", textInput("l-email", "email", "text", "username", "name@example.com"), "email")}
      ${fld("l-pw", "الباسورد", pwInput("l-pw", "pw", "current-password"), "pw")}
      <button class="btn auth-btn" type="submit" ${lock ? "disabled" : ""}>${I("right-to-bracket")}${lock ? `استنى ${lock} ثانية` : "دخول"}</button>
      <p class="auth-note">ما عندكش حساب؟ <a href="#/signup${qs()}"><b>أنشئ حساب عميل</b></a><br><a href="#/">${I("house")} رجوع للموقع</a></p>
    </form>`;
  }
  function signupPage() {
    return wrap(`<form class="card auth-card" data-auth-form="signup" novalidate>
      ${head("user-plus", "إنشاء حساب عميل", "سجّل بالإيميل عشان تحجز وتتابع حجوزاتك. لو مش عايز حساب تقدر تحجز بالاسم ورقم الموبايل بس.")}
      ${fld("g-name", "الاسم", textInput("g-name", "name", "text", "name"), "name")}
      ${fld("g-phone", "رقم الموبايل", textInput("g-phone", "phone", "tel", "tel", "01XXXXXXXXX").replace("<input", '<input dir="ltr" inputmode="tel"'), "phone")}
      ${fld("g-email", "الإيميل", textInput("g-email", "email", "email", "username", "name@example.com"), "email")}
      ${fld("g-pw", "الباسورد", pwInput("g-pw", "pw", "new-password"), "pw", meter(vals.pw || ""))}
      ${fld("g-pw2", "تأكيد الباسورد", pwInput("g-pw2", "pw2", "new-password"), "pw2")}
      <button class="btn auth-btn" type="submit">${I("user-plus")}إنشاء الحساب</button>
      <p class="auth-note">عندك حساب؟ <a href="#/login${qs()}"><b>سجّل دخول</b></a><br>نسخة تجريبية: الحساب بيتحفظ في المتصفح ده بس.</p>
    </form>`);
  }
  const loginPage = () => wrap(`<div class="card auth-card">${loginInner()}</div>`);

  const FAIL = "er-auth-fail";
  const lockLeft = () => { const f = LS.get(FAIL, { n: 0, until: 0 }); return Math.max(0, Math.ceil((f.until - Date.now()) / 1000)); };

  function gate(r) {
    if (!AUTH_STATE.setup) { vals = vals.__setup ? vals : { __setup: 1 }; return setupCard(); }
    const p = r.parts[0];
    if (p === "setup") { location.hash = SESSION ? home(SESSION) : "#/login"; return ""; }
    if (p === "signup") { if (SESSION) { location.hash = home(SESSION); return ""; } return signupPage(); }
    if (p === "login") { if (SESSION) { location.hash = home(SESSION); return ""; } return loginPage(); }
    return null;
  }
  function after() { const f = document.querySelector("[data-auth-form] .inp"); if (f && !vals.__focused) { vals.__focused = 1; f.focus({ preventScroll: true }); } tickLock(); }

  let tm = null;
  function tickLock() {
    clearInterval(tm);
    if (!lockLeft()) return;
    tm = setInterval(() => { const b = document.querySelector('[data-auth-form="login"] .auth-btn'); if (!b) return clearInterval(tm); const l = lockLeft(); if (!l) { clearInterval(tm); b.disabled = false; b.innerHTML = I("right-to-bracket") + "دخول"; } else b.innerHTML = I("right-to-bracket") + "استنى " + l + " ثانية"; }, 500);
  }
  const rerender = () => { vals.__focused = 1; window.dispatchEvent(new HashChangeEvent("hashchange")); };

  async function submitSetup() {
    errs = {};
    const name = (vals.name || "").trim(), email = (vals.email || "").trim(), pw = vals.pw || "", pw2 = vals.pw2 || "";
    if (name.length < 2) errs.name = "اكتب الاسم";
    if (!EMAIL.test(email)) errs.email = "الإيميل غير صحيح";
    if (!strength(pw).ok) errs.pw = "الباسورد ضعيف: ٨ حروف على الأقل مع حروف كبيرة وصغيرة وأرقام أو رموز";
    if (pw2 !== pw) errs.pw2 = "الباسورد مش متطابق";
    if (Object.keys(errs).length) { rerender(); return; }
    if (AUTH_STATE.setup) { location.hash = "#/login"; return; } /* setup is allowed once only */
    const id = "u" + Date.now().toString(36), salt = newSalt();
    USERS.push({ id, name, email, role: "super", co: "*" }); saveUsers();
    AUTH_STATE.creds[id] = { salt, hash: await hash(pw, salt) };
    AUTH_STATE.setup = true; AUTH_STATE.session = id; saveAuth();
    vals = {}; errs = {};
    localStorage.removeItem("er-persona");
    location.hash = "#/platform"; location.reload();
  }
  async function submitSignup() {
    errs = {};
    const name = (vals.name || "").trim(), phone = nph(vals.phone), email = (vals.email || "").trim(), pw = vals.pw || "", pw2 = vals.pw2 || "";
    if (name.length < 2) errs.name = "اكتب الاسم";
    if (!PH.test(phone)) errs.phone = "اكتب رقم موبايل مصري صحيح (مثال: 01012345678)";
    else if (USERS.some((u) => u.co === CO_ID && u.phone && nph(u.phone) === phone)) errs.phone = "الرقم ده مسجل قبل كده. سجّل دخول.";
    if (!EMAIL.test(email)) errs.email = "الإيميل غير صحيح";
    else if (USERS.some((u) => u.co === CO_ID && (u.email || "").toLowerCase() === email.toLowerCase())) errs.email = "الإيميل ده مسجل قبل كده. سجّل دخول.";
    if (!strength(pw).ok) errs.pw = "الباسورد ضعيف: ٨ حروف على الأقل مع حروف كبيرة وصغيرة وأرقام أو رموز";
    if (pw2 !== pw) errs.pw2 = "الباسورد مش متطابق";
    if (Object.keys(errs).length) { rerender(); return; }
    const id = "u" + Date.now().toString(36), salt = newSalt();
    const u = { id, name, email, phone, role: "user", co: CO_ID };
    USERS.push(u); saveUsers();
    AUTH_STATE.creds[id] = { salt, hash: await hash(pw, salt) }; AUTH_STATE.session = id; saveAuth();
    vals = {}; errs = {}; localStorage.removeItem("er-persona");
    location.hash = home(u); location.reload();
  }
  async function submitLogin() {
    errs = {};
    if (lockLeft()) { rerender(); return; }
    const idf = (vals.email || "").trim().toLowerCase(), pw = vals.pw || "", byPhone = !idf.includes("@");
    if (byPhone ? !PH.test(nph(idf)) : !EMAIL.test(idf)) errs.email = "اكتب إيميل أو رقم موبايل صحيح";
    if (!pw) errs.pw = "اكتب الباسورد";
    if (Object.keys(errs).length) { rerender(); return; }
    const u = USERS.find((x) => (x.role === "super" || x.co === CO_ID) && (byPhone ? x.phone && nph(x.phone) === nph(idf) : (x.email || "").toLowerCase() === idf)), c = u && AUTH_STATE.creds[u.id];
    const ok = c && (await hash(pw, c.salt)) === c.hash;
    if (!ok) {
      const f = LS.get(FAIL, { n: 0, until: 0 }); f.n++; if (f.n >= 5) { f.until = Date.now() + 30000; f.n = 0; } LS.set(FAIL, f);
      errs.form = lockLeft() ? "محاولات كتير غلط. استنى شوية وجرّب تاني." : "الإيميل أو الباسورد غلط."; vals.pw = ""; rerender(); return;
    }
    LS.set(FAIL, { n: 0, until: 0 });
    AUTH_STATE.session = u.id; saveAuth(); vals = {}; errs = {};
    localStorage.removeItem("er-persona");
    location.hash = home(u); location.reload();
  }

  document.addEventListener("input", (e) => {
    const k = e.target.dataset && e.target.dataset.authIn; if (!k) return;
    vals[k] = e.target.value;
    if (k === "pw" && document.querySelector('[data-auth-form="setup"],[data-auth-form="signup"]')) { const m = document.querySelector(".pw-meter"); if (m) m.outerHTML = meter(vals.pw); }
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-auth]"); if (!b) return;
    if (b.dataset.auth === "eye") { const i = document.getElementById(b.dataset.v); if (i) { i.type = i.type === "password" ? "text" : "password"; b.innerHTML = I(i.type === "password" ? "eye" : "eye-slash"); } }
    if (b.dataset.auth === "logout") { AUTH_STATE.session = null; saveAuth(); localStorage.removeItem("er-persona"); location.hash = "#/login"; location.reload(); }
  });
  document.addEventListener("submit", (e) => {
    const f = e.target.closest("[data-auth-form]"); if (!f) return; e.preventDefault();
    if (f.dataset.authForm === "setup") submitSetup(); else if (f.dataset.authForm === "signup") submitSignup(); else submitLogin();
  });
  /* the login card embedded in the admin gate is inside a normal page: clear stale errors when leaving */
  let lastH = location.hash;
  window.addEventListener("hashchange", () => { if (location.hash !== lastH) { errs = {}; lastH = location.hash; } });

  /* used by the users/centers forms: the plain password is hashed here and never stored */
  async function setPassword(id, pw) { const salt = newSalt(); AUTH_STATE.creds[id] = { salt, hash: await hash(pw, salt) }; saveAuth(); }
  const linkCard = (id) => `<div class="card linkcard"><span class="muted">لينك المركز (العملاء اللي يدخلوا منه يتسجلوا ويحجزوا على المركز ده)</span><div class="row" style="flex-wrap:nowrap;gap:8px"><code dir="ltr">${E(centerLink(id))}</code><button class="btn sm sec" type="button" data-copy="${E(centerLink(id))}">${I("copy")}نسخ</button></div></div>`;
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-copy]"); if (!b) return; const t = b.dataset.copy; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(() => { const x = document.createElement("textarea"); x.value = t; document.body.append(x); x.select(); try { document.execCommand("copy"); } catch (_) {} x.remove(); }).finally(() => { const o = b.innerHTML; b.innerHTML = I("check") + "اتنسخ"; setTimeout(() => (b.innerHTML = o), 1500); }); });
  const backBtn = (fb) => `<button class="btn sm ghost back-btn" type="button" data-back="${fb || "#/"}">${I("arrow-right")}رجوع</button>`;
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-back]"); if (!b) return; e.preventDefault(); if (history.length > 1 && document.referrer !== "" || history.length > 2) history.back(); else location.hash = b.dataset.back; });
  /* section navigation: sidebar drawer on mobile, plus a switch between the organised horizontal bar and the sidebar */
  const NAVK = "er-nav-mode"; const navPref = () => (localStorage.getItem(NAVK) === "side" ? "side" : "bar");
  const PINK = "er-nav-pin"; const pinned = () => localStorage.getItem(PINK) === "1";
  const applyNav = () => { const h = document.documentElement.classList; h.toggle("nav-side", navPref() === "side"); h.toggle("nav-pin", pinned()); };
  applyNav();
  const navTools = () => `<div class="navtools">${backBtn("#/")}<button class="btn sm sec menu-btn"  type="button" data-nav="open" aria-label="القائمة">${I("bars")}القائمة</button></div>`;
  const navMode = (withPin) => `<div class="nav-mode"><small>شكل التنقل</small>${withPin ? `<button type="button" class="pin-row" data-nav="pin" aria-pressed="${pinned()}">${I("thumbtack")}<span>${pinned() ? "إلغاء تثبيت القائمة" : "تثبيت القائمة (تفضل ظاهرة)"}</span></button>` : ""}<div class="seg" role="group"><button type="button" data-nav="bar" aria-pressed="${navPref() === "bar"}">${I("grip")}شريط أفقي</button><button type="button" data-nav="side" aria-pressed="${navPref() === "side"}">${I("table-columns")}قائمة جانبية</button></div></div>`;
  const closeNav = () => { document.documentElement.classList.remove("nav-open"); document.querySelector(".nav-scrim")?.remove(); };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-nav]"), s = e.target.closest(".nav-scrim");
    if (s) { closeNav(); return; }
    if (b) {
      const v = b.dataset.nav;
      if (v === "close") { closeNav(); return; }
      if (v === "pin") { localStorage.setItem(PINK, pinned() ? "0" : "1"); applyNav(); closeNav(); location.reload(); return; }
      if (v === "open") { const sd = document.querySelector(".adm-side"); if (sd && sd.closest(".plat") && !sd.querySelector(".nav-close")) sd.insertAdjacentHTML("afterbegin", `<button class="nav-close" type="button" data-nav="close" aria-label="إغلاق">${I("xmark")}</button>`); document.documentElement.classList.add("nav-open"); if (!document.querySelector(".nav-scrim")) (document.querySelector(".adm") || document.body).insertAdjacentHTML("afterbegin", '<div class="nav-scrim"></div>'); }
      else { localStorage.setItem(NAVK, v); applyNav(); closeNav(); location.reload(); }
      return;
    }
    if (document.documentElement.classList.contains("nav-open") && e.target.closest(".adm-side a")) closeNav();
  });
  window.addEventListener("hashchange", closeNav);
  return { gate, after, loginCard, linkCard, backBtn, navTools, navMode, setPassword, strong: (pw) => strength(pw).ok };
})();
