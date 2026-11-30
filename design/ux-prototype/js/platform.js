/* المنصة: الشركات (للسوبر أدمن) والمستخدمين والأدوار. السوبر أدمن بيضيف المركز، وأدمن المركز بيدير بياناته وخدماته بس. */
const PLAT = (() => {
  let X;
  const P = { form: null, errs: {}, uform: null, uerrs: {} };
  const ROLES = { super: ["crown", "سوبر أدمن", "Super admin"], admin: ["user-gear", "أدمن مركز", "Center admin"], staff: ["user-shield", "موظف", "Staff"], user: ["user", "مستخدم", "User"] };
  const ic = (n) => X.ic(n), esc = (s) => X.esc(s);
  const coName = (id) => (id === "*" ? "كل الشركات" : (COMPANIES.find((c) => c.id === id) || {}).nameEn || id);
  const tag = (r) => `<span class="tag ${r === "super" ? "warn" : r === "admin" ? "ok" : "mute"}">${ic(ROLES[r][0])} ${ROLES[r][1]}</span>`;
  const mark = (c, sz) => X.logoMark({ nameEn: c.nameEn, logo: c.logo }, sz);
  const fld = (id, label, inner, err, hint) => `<div class="fld ${err ? "bad" : ""}"><label for="${id}">${label}</label>${inner}${hint ? `<small class="muted">${hint}</small>` : ""}<div class="msg">${err ? ic("circle-exclamation") + esc(err) : ""}</div></div>`;
  const countOf = (id, k) => { const v = LS.get(ckFor(id, k), null); return Array.isArray(v) ? v.length : id === "er" ? (k === "er-services-v1" ? SERVICES.length : 0) : id === "nile" && k === "er-services-v1" ? NILE_SERVICES.length : 0; };
  const owner = (id) => USERS.find((u) => u.role === "admin" && u.co === id);

  const avatar = (u, sz) => u.avatar ? `<img class="avt" src="${esc(u.avatar)}" alt="" width="${sz}" height="${sz}" style="width:${sz}px;height:${sz}px">` : `<span class="avt avt-l" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz * .45)}px" aria-hidden="true">${esc([...(u.name || "?").trim()][0] || "?")}</span>`;
  function personaBox() {
    return `<div class="persona">${SESSION && SESSION.role === "super" ? `<small>عرض كـ (تجربة)</small><select data-plat="persona" aria-label="عرض كمستخدم تاني للتجربة">${[SESSION, ...USERS.filter((u) => u.id !== SESSION.id)].map((u) => `<option value="${u.id}" ${u.id === PERSONA.id ? "selected" : ""}>${u.id === SESSION.id ? "أنا · " : ""}${esc(u.name)} · ${ROLES[u.role][1]}</option>`).join("")}</select>` : ""}<a class="ni" href="#/profile">${avatar(PERSONA, 22)}<span>ملفي الشخصي</span></a><button class="ni" data-plat="layout" aria-label="تغيير شكل القائمة">${ic(ADM_LAYOUT === "top" ? "table-columns" : "bars-staggered")}<span>${ADM_LAYOUT === "top" ? "قائمة جانبية" : "قائمة أفقية"}</span></button>${SESSION ? `<button class="ni" data-auth="logout">${ic("right-from-bracket")}<span>تسجيل الخروج</span></button>` : ""}</div>`;
  }
  function gate() {
    if (GUEST) return AUTH.loginCard();
    const plat = /^#\/platform/.test(location.hash);
    return X.stateBox("err", "lock", "مفيش صلاحية للوحة الإدارة", plat ? "لوحة المنصة للسوبر أدمن بس." : "حسابك مستخدم عادي. لوحة الإدارة لأدمن المركز أو السوبر أدمن.", `<a class="btn" href="#/">${ic("house")}رجوع للموقع</a>`) + `<div style="max-width:360px;margin:0 auto">${personaBox()}</div>`;
  }

  /* ───── الشركات ───── */
  const blankCo = () => ({ nameEn: "", color: THEMES[1].hex, logo: "", ownerName: "", ownerEmail: "", ownerPassword: "" });
  function companiesView() {
    const f = P.form, e = P.errs;
    const list = COMPANIES.map((c) => { const o = owner(c.id); const cur = c.id === CO_ID; return `<article class="card co-row ${cur ? "cur" : ""}"><div class="co-mark">${mark(c, 52)}</div>
      <div class="co-id"><b dir="ltr">${esc(c.nameEn)}</b><div class="meta"><span class="co-sw" style="background:${esc(c.color || "#0B7A83")}" aria-label="لون الشركة"></span>${c.sample ? `<span class="tag mute">نموذج</span>` : ""}${cur ? `<span class="tag ok">${ic("eye")} معروضة دلوقتي</span>` : ""}</div>
      <div class="meta"><span>${ic("hand-holding-heart")} ${X.num(countOf(c.id, "er-services-v1"))} خدمة</span><span>${ic("user-gear")} ${o ? esc(o.name) : "مفيش أدمن"}</span></div></div>
      ${AUTH.linkCard(c.id)}
      <div class="co-theme"><span class="muted">الثيم</span><select data-plat-co-theme="${c.id}" aria-label="الثيم">${THEMES.map((t) => `<option value="${t.hex}" ${String(c.color).toUpperCase() === t.hex.toUpperCase() ? "selected" : ""}>${LANG === "en" ? t.en : t.ar}</option>`).join("")}</select></div>
      <div class="row co-act"><button class="btn sm sec" data-plat="addadmin" data-v="${c.id}">${ic("user-plus")}إضافة أدمن</button><button class="btn sm sec" data-plat="open" data-v="${c.id}">${ic("arrow-up-right-from-square")}الموقع</button><button class="btn sm" data-plat="manage" data-v="${c.id}">${ic("gear")}إدارة</button></div></article>`; }).join("");
    const form = f ? `<div class="card comp co-form"><div class="row" style="justify-content:space-between"><h3>مركز جديد</h3><button class="btn sm ghost" data-plat="cancel">${ic("xmark")}إلغاء</button></div>
      ${fld("co-n", "اسم المركز (English)", `<input id="co-n" class="inp" dir="ltr" data-plat-f="nameEn" value="${esc(f.nameEn)}" maxlength="40" placeholder="e.g. CAIRO PHYSIO">`, e.nameEn)}
      <div class="cgrid2"><div class="fld"><span class="lbl-i">الثيم (لون الهوية)</span><div class="thm" role="group" aria-label="الثيم">${THEMES.map((t) => `<button type="button" data-plat="pickthemef" data-v="${t.hex}" aria-pressed="${f.color === t.hex}"><i style="background:${t.hex}"></i>${LANG === "en" ? t.en : t.ar}</button>`).join("")}</div><small class="muted">بيتحول لباقي ألوان الموقع تلقائي.</small></div>
      <div class="fld"><span class="lbl-i">الشعار <span class="opt-l">(اختياري)</span></span><div class="row">${f.logo ? mark({ nameEn: f.nameEn || "?", logo: f.logo }, 48) : mark({ nameEn: f.nameEn || "?" }, 48)}<label class="btn sm sec" for="co-logo" tabindex="0">${ic("upload")}رفع شعار</label><input type="file" id="co-logo" class="sr" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-plat-file></div><small class="muted">لو مفيش شعار بيظهر حرف أول الاسم بلون المركز.${e.logo ? " " + esc(e.logo) : ""}</small></div></div>
      <h4 style="margin:6px 0">صاحب المركز (أدمن)</h4>
      <div class="cgrid2">${fld("co-on", "الاسم", `<input id="co-on" class="inp" data-plat-f="ownerName" value="${esc(f.ownerName)}" maxlength="50">`, e.ownerName)}${fld("co-oe", "الإيميل", `<input id="co-oe" class="inp" dir="ltr" inputmode="email" data-plat-f="ownerEmail" value="${esc(f.ownerEmail)}">`, e.ownerEmail)}</div>
      ${fld("co-op", "الباسورد", `<input id="co-op" class="inp" type="password" dir="ltr" autocomplete="new-password" data-plat-f="ownerPassword" value="${esc(f.ownerPassword || "")}" maxlength="128">`, e.ownerPassword, "٨ حروف على الأقل مع حروف كبيرة وصغيرة وأرقام أو رموز")}
      <div class="row"><button class="btn" data-plat="cosave">${ic("floppy-disk")}إضافة المركز</button><button class="btn ghost" data-plat="cancel">إلغاء</button></div></div>` : "";
    return `<div class="stack"><div class="card gtop"><div class="row" style="justify-content:space-between;width:100%"><div><h3>الشركات والمراكز</h3><p class="muted">${X.num(COMPANIES.length)} مركز على المنصة. السوبر أدمن بيضيف المركز وصاحبه، وصاحب المركز بيدير اسمه وشعاره وخدماته.</p></div><button class="btn" data-plat="conew">${ic("plus")}إضافة مركز</button></div></div>${form}<div class="sva-list">${list}</div></div>`;
  }

  /* ───── المستخدمون ───── */
  const blankU = () => ({ name: "", email: "", password: "", role: "user", perms: ["services", "gallery"], co: P.scope === "platform" ? COMPANIES[0].id : CO_ID });
  function usersView(scope) {
    P.scope = scope === "platform" ? "platform" : "center"; const plat = P.scope === "platform";
    const rows = USERS.filter((u) => plat ? ROLE === "super" : u.co === CO_ID);
    const f = P.uform, e = P.uerrs;
    const roleOpts = plat ? ["super", "admin", "staff", "user"] : ROLE === "admin" ? ["admin", "staff", "user"] : ["staff", "user"];
    const pwFld = (f) => fld("u-p", "الباسورد" + (f.id ? " (اتركه فاضي لو مش هتغيره)" : ""), `<input id="u-p" class="inp" type="password" dir="ltr" autocomplete="new-password" data-plat-uf="password" value="${esc(f.password || "")}" maxlength="128">`, e.password, "٨ حروف على الأقل مع حروف كبيرة وصغيرة وأرقام أو رموز");
    const form = f ? `<div class="card comp"><div class="row" style="justify-content:space-between"><h3>${f.id ? "تعديل المستخدم" : "مستخدم جديد"}</h3><button class="btn sm ghost" data-plat="ucancel">${ic("xmark")}إلغاء</button></div>
      <div class="cgrid2">${fld("u-n", "الاسم", `<input id="u-n" class="inp" data-plat-uf="name" value="${esc(f.name)}" maxlength="50">`, e.name)}${fld("u-e", "الإيميل", `<input id="u-e" class="inp" dir="ltr" data-plat-uf="email" value="${esc(f.email)}">`, e.email)}</div>
      <div class="cgrid2">${fld("u-r", "الدور", `<select id="u-r" class="inp" data-plat-uf="role">${roleOpts.map((r) => `<option value="${r}" ${f.role === r ? "selected" : ""}>${ROLES[r][1]}</option>`).join("")}</select>`)}
      ${plat && f.role !== "super" ? fld("u-c", "الشركة", `<select id="u-c" class="inp" data-plat-uf="co">${COMPANIES.map((c) => `<option value="${c.id}" ${f.co === c.id ? "selected" : ""}>${esc(c.nameEn)}</option>`).join("")}</select>`) : ""}</div>
      ${f.role !== "user" ? pwFld(f) : ""}
      ${f.role === "staff" ? `<div class="fld"><span class="lbl-i">الصلاحيات</span><div class="perms">${PERMS.filter((q) => canPerm(q[0])).map(([k, i, l]) => `<label class="perm"><input type="checkbox" data-plat-perm="${k}" ${(f.perms || []).includes(k) ? "checked" : ""}><span>${ic(i)}${l}</span></label>`).join("")}</div><small class="muted">الموظف يدخل لوحة المركز ويشوف الأجزاء المحددة بس.</small></div>` : ""}
      <div class="row"><button class="btn" data-plat="usave">${ic("floppy-disk")}${f.id ? "حفظ" : "إضافة"}</button></div></div>` : "";
    const list = rows.map((u) => `<article class="card sva-row"><div class="simgw">${avatar(u, 48)}</div><div class="sva-id"><b>${esc(u.name)}${u.id === PERSONA.id ? ` <span class="tag ok">أنت</span>` : ""}</b><div class="meta">${tag(u.role)}<span dir="ltr">${esc(u.email)}</span><span>${ic("building")} ${esc(coName(u.co))}</span>${u.sample ? `<span class="tag mute">نموذج</span>` : ""}</div>${u.role === "staff" ? `<div class="meta">${(u.perms || []).length ? PERMS.filter((q) => (u.perms || []).includes(q[0])).map((q) => `<span class="tag mute">${ic(q[1])} ${q[2]}</span>`).join("") : `<span class="muted">من غير صلاحيات</span>`}</div>` : ""}</div>
      <div class="row sva-act">${(plat || u.id === PERSONA.id) ? `<a class="btn sm sec" href="#/profile/${u.id}">${ic("id-card")}الملف</a>` : ""}${(u.id !== PERSONA.id && canPerm("users") && (ROLE !== "staff" || (u.role !== "admin" && u.role !== "super"))) ? `<button class="btn sm sec" data-plat="uedit" data-v="${u.id}">${ic("pen")}صلاحيات</button>` : ""}${(u.id !== PERSONA.id && (ROLE !== "staff" || (u.role !== "admin" && u.role !== "super"))) ? `<button class="btn sm ghost danger-t" data-plat="udel" data-v="${u.id}" aria-label="حذف ${esc(u.name)}">${ic("trash")}</button>` : ""}</div></article>`).join("");
    return `<div class="stack"><div class="card gtop"><div class="row" style="justify-content:space-between;width:100%"><div><h3>المستخدمون والأدوار</h3><p class="muted">${plat ? "كل مستخدمي المنصة. السوبر أدمن يتحكم في كل الشركات." : "مستخدمو مركزك. ضيف موظف وحدد له صلاحياته، أو أدمن تاني، أو عميل."}</p></div><div class="row">${plat ? `<button class="btn sec" data-plat="unewsuper">${ic("crown")}إضافة سوبر أدمن</button>` : ""}<button class="btn" data-plat="unew">${ic("user-plus")}مستخدم جديد</button></div></div></div>${form}<div class="sva-list">${list}</div></div>`;
  }


  /* ───── منطقة السوبر أدمن (منفصلة عن لوحة المركز) ───── */
  const PNAV = [["dashboard", "gauge-high", "لوحة المنصة"], ["centers", "city", "المراكز"], ["users", "users", "المستخدمون"]];
  function platformPage(r) {
    if (ROLE !== "super") return `<div class="wrap">${gate()}</div>`;
    const sec = PNAV.some((n) => n[0] === r.parts[1]) ? r.parts[1] : "dashboard";
    const admins = USERS.filter((u) => u.role === "admin").length;
    const svcs = COMPANIES.reduce((a, c) => a + countOf(c.id, "er-services-v1"), 0);
    const stat = (i, n, l) => `<div class="card pstat"><span class="pi">${ic(i)}</span><b>${X.num(n)}</b><span class="muted">${l}</span></div>`;
    const recent = COMPANIES.slice().reverse().slice(0, 4).map((c) => { const o = owner(c.id); return `<article class="card co-row"><div class="co-mark">${mark(c, 44)}</div><div class="co-id"><b dir="ltr">${esc(c.nameEn)}</b><div class="meta"><span class="co-sw" style="background:${esc(c.color || "#0B7A83")}"></span><span>${ic("user-gear")} ${o ? esc(o.name) : "مفيش أدمن"}</span></div></div><div class="row co-act"><button class="btn sm" data-plat="manage" data-v="${c.id}">${ic("gear")}إدارة</button></div></article>`; }).join("");
    const body = sec === "dashboard"
      ? `<div class="pgrid">${stat("city", COMPANIES.length, "مركز على المنصة")}${stat("user-gear", admins, "أدمن مراكز")}${stat("users", USERS.length, "كل المستخدمين")}${stat("hand-holding-heart", svcs, "خدمة")}</div>
         <div class="card gtop" style="margin-top:14px"><div class="row" style="justify-content:space-between;width:100%"><div><h3>أحدث المراكز</h3><p class="muted">أضف مركز جديد أو ادخل لأي مركز لإدارته.</p></div><button class="btn" data-plat="conew">${ic("plus")}إضافة مركز</button></div></div><div class="sva-list" style="margin-top:12px">${recent}</div><div class="card" style="margin-top:14px"><h3>مظهر لوحات الإدارة</h3><p class="muted" style="margin-bottom:10px">الثيم ده بيتطبق على لوحة المنصة ولوحات كل المراكز. كل مركز له ثيم موقعه من تبويب المراكز.</p><div class="thm" role="group" aria-label="ثيم الإدارة">${THEMES.map((t) => `<button type="button" data-plat="admintheme" data-v="${t.hex}" aria-pressed="${ADMIN_THEME.hex === t.hex}"><i style="background:${t.hex}"></i>${LANG === "en" ? t.en : t.ar}</button>`).join("")}</div></div>`
      : sec === "centers" ? companiesView() : usersView("platform");
    const T = { dashboard: ["لوحة المنصة", "نظرة سريعة على المراكز والمستخدمين."], centers: ["المراكز", "أضف مركز جديد بلونه وشعاره وصاحبه، وادخل أي مركز تديره."], users: ["المستخدمون والأدوار", "سوبر أدمن فوق، وأدمن لكل مركز، ومستخدمين."] }[sec];
    return `<div class="adm plat"><aside class="adm-side"><div class="alogo"><span class="lmark plat-mark">${ic("crown")}</span><div><b>منصة المراكز</b><small>سوبر أدمن</small></div></div>
      <nav>${PNAV.map(([k, i, l]) => `<a class="ni ${sec === k ? "on" : ""}" href="#/platform/${k}" ${sec === k ? 'aria-current="page"' : ""}>${ic(i)}<span>${l}</span></a>`).join("")}</nav>
      <div class="plat-cos"><small>ادخل مركز</small>${COMPANIES.map((c) => `<button class="ni" data-plat="manage" data-v="${c.id}">${mark(c, 22)}<span dir="ltr">${esc(c.nameEn)}</span></button>`).join("")}</div>
      ${AUTH.navMode(true)}
      ${personaBox()}</aside>
    <div class="adm-main"><header class="adm-top"><div>${AUTH.navTools()}<h1>${T[0]}</h1><p class="muted">${T[1]}</p></div></header><div class="atabs ptabs" role="tablist">${PNAV.map(([k, i, l]) => `<a role="tab" href="#/platform/${k}" aria-selected="${sec === k}">${ic(i)}<span>${l}</span></a>`).join("")}</div><div class="gal-wrap">${body}</div></div></div>`;
  }


  /* ───── الملف الشخصي ───── */
  const PF = { err: {}, draft: null, id: null };
  function profilePage(r) {
    const tid = r.parts[1] || PERSONA.id;
    const u = USERS.find((x) => x.id === tid);
    if (!u || (ROLE !== "super" && u.id !== PERSONA.id)) return `<div class="wrap">${X.stateBox("err", "lock", "مفيش صلاحية", "تقدر تفتح ملفك الشخصي بس.", `<a class="btn" href="#/profile">${ic("id-card")}ملفي</a>`)}</div>`;
    if (PF.id !== u.id || !PF.draft) { PF.id = u.id; PF.draft = { name: u.name || "", email: u.email || "", phone: u.phone || "", title: u.title || "", bio: u.bio || "", avatar: u.avatar || "" }; PF.err = {}; }
    const f = PF.draft, e = PF.err, mine = u.id === PERSONA.id;
    const back = ROLE === "super" ? "#/platform" : ROLE === "admin" || ROLE === "staff" ? "#/admin" : "#/";
    const backL = ROLE === "super" ? "لوحة المنصة" : ROLE === "admin" || ROLE === "staff" ? "لوحة المركز" : "الموقع";
    return `<div class="prof wrap narrow"><a class="btn sm ghost" href="${back}">${ic("arrow-right")}${backL}</a>
      <div class="card prof-head"><div class="prof-av">${avatar(f.name ? { name: f.name, avatar: f.avatar } : u, 96)}</div>
        <div class="prof-id"><h1>${esc(f.name || u.name)}</h1><div class="meta">${tag(u.role)}<span>${ic("building")} ${esc(coName(u.co))}</span>${mine ? `<span class="tag ok">أنت</span>` : ""}</div>
        <div class="row" style="margin-top:10px"><label class="btn sm sec" for="pf-file">${ic("camera")}صورة جديدة</label><input id="pf-file" type="file" accept="image/png,image/jpeg,image/webp" hidden data-pf-file>${f.avatar ? `<button class="btn sm ghost" data-plat="pf-rm">${ic("trash")}إزالة الصورة</button>` : ""}</div>${e.avatar ? `<div class="msg">${ic("circle-exclamation")}${esc(e.avatar)}</div>` : ""}</div></div>
      <div class="card"><h3>البيانات</h3>
        <div class="cgrid2">${fld("pf-n", "الاسم", `<input id="pf-n" class="inp" data-pf="name" value="${esc(f.name)}" maxlength="50">`, e.name)}${fld("pf-t", "المسمى الوظيفي", `<input id="pf-t" class="inp" data-pf="title" value="${esc(f.title)}" maxlength="60">`)}</div>
        <div class="cgrid2">${fld("pf-e", "الإيميل", `<input id="pf-e" class="inp" dir="ltr" data-pf="email" value="${esc(f.email)}">`, e.email)}${fld("pf-p", "الموبايل", `<input id="pf-p" class="inp" dir="ltr" inputmode="tel" data-pf="phone" value="${esc(f.phone)}" maxlength="20">`, e.phone)}</div>
        ${fld("pf-b", "نبذة عنك", `<textarea id="pf-b" class="inp" rows="3" data-pf="bio" maxlength="240">${esc(f.bio)}</textarea>`)}
        <div class="row"><button class="btn" data-plat="pf-save">${ic("floppy-disk")}حفظ الملف</button></div></div>
      ${mine && ROLE !== "user" ? `<div class="card"><h3>شكل القائمة في لوحات الإدارة</h3><p class="muted" style="margin-bottom:10px">اختار قائمة جانبية أو شريط أفقي فوق.</p><div class="thm" role="group"><button type="button" data-plat="layout-set" data-v="side" aria-pressed="${ADM_LAYOUT === "side"}">${ic("table-columns")}جانبية</button><button type="button" data-plat="layout-set" data-v="top" aria-pressed="${ADM_LAYOUT === "top"}">${ic("grip-lines")}أفقية</button></div></div>` : ""}
      ${u.sample ? `<p class="muted">حساب تجريبي: الملف بيتحفظ في المتصفح بس.</p>` : ""}</div>`;
  }

  function switchCo(id, hash) { localStorage.setItem("er-co", id); location.hash = hash; location.reload(); }
  function click(a, v, el) {
    switch (a) {
      case "persona": break;
      case "conew": P.form = blankCo(); P.errs = {}; if (!/^#\/platform\/centers/.test(location.hash)) { location.hash = "#/platform/centers"; } X.render(); document.querySelector(".co-form")?.scrollIntoView({ block: "center" }); break;
      case "cancel": P.form = null; P.errs = {}; X.render(); break;
      case "open": switchCo(v, "#/"); break;
      case "manage": switchCo(v, "#/admin/info"); break;
      case "cosave": {
        const f = P.form, e = {};
        if (f.nameEn.trim().length < 2) e.nameEn = "اكتب اسم المركز (حرفين على الأقل)";
        else if (COMPANIES.some((c) => c.nameEn.toLowerCase() === f.nameEn.trim().toLowerCase())) e.nameEn = "فيه مركز بنفس الاسم";
        if (whiteContrast(f.color) < 4.5) e.color = "اللون فاتح، الكلام الأبيض عليه مش مقروء. اختار لون أغمق.";
        if (f.ownerName.trim().length < 2) e.ownerName = "اسم صاحب المركز مطلوب";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.ownerEmail.trim())) e.ownerEmail = "الإيميل غير صحيح";
        else if (USERS.some((u) => u.email.toLowerCase() === f.ownerEmail.trim().toLowerCase())) e.ownerEmail = "الإيميل ده مستخدم قبل كده";
        if (!AUTH.strong(f.ownerPassword || "")) e.ownerPassword = "الباسورد ضعيف: ٨ حروف على الأقل مع حروف كبيرة وصغيرة وأرقام أو رموز";
        P.errs = e; if (Object.keys(e).length) { X.render(); X.toast("في بيانات محتاجة تتصلح", "err"); return; }
        const id = "c" + Date.now().toString(36);
        COMPANIES.push({ id, nameEn: f.nameEn.trim(), color: f.color, logo: f.logo || "" }); saveCompanies();
        const oid = "u" + Date.now().toString(36); USERS.push({ id: oid, name: f.ownerName.trim(), email: f.ownerEmail.trim(), role: "admin", co: id }); saveUsers(); AUTH.setPassword(oid, f.ownerPassword);
        P.form = null; X.render(); X.toast("اتضاف المركز وصاحبه. صاحب المركز يقدر يكمل بياناته"); break; }
      case "addadmin": P.scope = "platform"; P.uform = Object.assign(blankU(), { role: "admin", co: v }); P.uerrs = {}; location.hash = "#/platform/users"; X.render(); break;
      case "pickthemef": P.form.color = v; X.render(); break;
      case "admintheme": localStorage.setItem("er-admin-theme", (themeOf(v) || THEMES[0]).id); location.reload(); break;
      case "unewsuper": P.scope = "platform"; P.uform = Object.assign(blankU(), { role: "super" }); P.uerrs = {}; if (!/^#\/platform\/users/.test(location.hash)) location.hash = "#/platform/users"; X.render(); break;
      case "layout": localStorage.setItem("er-admin-layout", ADM_LAYOUT === "top" ? "side" : "top"); location.reload(); break;
      case "pf-rm": PF.draft.avatar = ""; X.render(); break;
      case "layout-set": if (v !== ADM_LAYOUT) { localStorage.setItem("er-admin-layout", v); location.reload(); } break;
      case "pf-save": {
        const f = PF.draft, e = {}, u = USERS.find((x) => x.id === PF.id);
        if (f.name.trim().length < 2) e.name = "الاسم مطلوب";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "الإيميل غير صحيح"; else if (USERS.some((x) => x.id !== u.id && x.email.toLowerCase() === f.email.trim().toLowerCase())) e.email = "الإيميل ده مستخدم قبل كده";
        if (f.phone.trim() && !/^[+0-9\s-]{8,20}$/.test(f.phone.trim())) e.phone = "رقم الموبايل غير صحيح";
        PF.err = e; if (Object.keys(e).length) { X.render(); X.toast("في بيانات محتاجة تتصلح", "err"); return; }
        Object.assign(u, { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), title: f.title.trim(), bio: f.bio.trim(), avatar: f.avatar }); saveUsers(); PF.draft = null; X.render(); X.toast("اتحفظ الملف الشخصي"); break; }
      case "uedit": { const t = USERS.find((x) => x.id === v); if (t) { P.scope = P.scope || "center"; P.uform = { ...t, perms: [...(t.perms || [])] }; P.uerrs = {}; X.render(); document.querySelector(".comp")?.scrollIntoView({ block: "center" }); } break; }
      case "unew": P.uform = blankU(); P.uerrs = {}; X.render(); break;
      case "ucancel": P.uform = null; X.render(); break;
      case "usave": {
        const f = P.uform, e = {};
        if (f.name.trim().length < 2) e.name = "الاسم مطلوب";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "الإيميل غير صحيح"; else if (USERS.some((u) => u.id !== f.id && u.email.toLowerCase() === f.email.trim().toLowerCase())) e.email = "الإيميل ده مستخدم قبل كده";
        if (ROLE !== "super" && f.role === "super") e.role = "مينفعش";
        if (f.role !== "user" && (!f.id || f.password) && !AUTH.strong(f.password || "")) e.password = "الباسورد ضعيف: ٨ حروف على الأقل مع حروف كبيرة وصغيرة وأرقام أو رموز";
        P.uerrs = e; if (Object.keys(e).length) { X.render(); X.toast("في بيانات محتاجة تتصلح", "err"); return; }
        if (ROLE === "staff" && (f.role === "admin" || f.role === "super")) { X.toast("مينفعش", "err"); return; }
        const perms = f.role === "staff" ? (f.perms || []).filter(canPerm) : [];
        if (f.id) { const t = USERS.find((x) => x.id === f.id); if (t) { if (t.role === "super" && f.role !== "super" && USERS.filter((x) => x.role === "super").length < 2) { X.toast("لازم يفضل سوبر أدمن واحد على الأقل", "err"); return; } Object.assign(t, { name: f.name.trim(), email: f.email.trim(), role: f.role, perms }); if (t && f.password) AUTH.setPassword(t.id, f.password); } saveUsers(); P.uform = null; X.render(); X.toast("اتحفظت الصلاحيات"); break; }
        const nid = "u" + Date.now().toString(36); USERS.push({ id: nid, name: f.name.trim(), email: f.email.trim(), role: f.role, perms, co: f.role === "super" ? "*" : P.scope === "platform" ? f.co : CO_ID }); saveUsers(); if (f.role !== "user") AUTH.setPassword(nid, f.password); P.uform = null; X.render(); X.toast("اتضاف المستخدم"); break; }
      case "udel": { const u = USERS.find((x) => x.id === v); if (u.role === "super" && USERS.filter((x) => x.role === "super").length < 2) { X.toast("لازم يفضل سوبر أدمن واحد على الأقل", "err"); return; } USERS.splice(USERS.indexOf(u), 1); saveUsers(); X.render(); X.toast("اتحذف المستخدم"); break; }
    }
  }
  function init(ctx) {
    X = ctx;
    document.addEventListener("click", (ev) => { const el = ev.target.closest("[data-plat]"); if (el && el.tagName !== "SELECT") click(el.dataset.plat, el.dataset.v, el); });
    document.addEventListener("input", (ev) => { const pf = ev.target.closest("[data-pf]"); if (pf && PF.draft) { PF.draft[pf.dataset.pf] = pf.value; delete PF.err[pf.dataset.pf]; } });
    document.addEventListener("input", (ev) => {
      const f = ev.target.closest("[data-plat-f]"); if (f && P.form) { P.form[f.dataset.platF] = f.value; delete P.errs[f.dataset.platF]; return; }
      const u = ev.target.closest("[data-plat-uf]"); if (u && P.uform) { P.uform[u.dataset.platUf] = u.value; delete P.uerrs[u.dataset.platUf]; if (u.tagName === "SELECT") X.render(); }
    });
    document.addEventListener("change", (ev) => {
      const pm = ev.target.closest("[data-plat-perm]"); if (pm && P.uform) { const s = new Set(P.uform.perms || []); pm.checked ? s.add(pm.dataset.platPerm) : s.delete(pm.dataset.platPerm); P.uform.perms = [...s]; return; }
      const ct = ev.target.closest("select[data-plat-co-theme]"); if (ct) { const c = COMPANIES.find((x) => x.id === ct.dataset.platCoTheme); if (c) { c.color = ct.value; saveCompanies(); X.toast("اتحفظ الثيم"); X.render(); } return; }
      const p = ev.target.closest('select[data-plat="persona"]'); if (p) { localStorage.setItem("er-persona", p.value); location.hash = "#/admin"; location.reload(); return; }
      const pfl = ev.target.closest("[data-pf-file]"); if (pfl && pfl.files[0] && PF.draft) { const file = pfl.files[0];
        if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 4 * 1048576) { PF.err.avatar = "الصورة PNG/JPG/WebP وأقل من ٤ ميجا."; X.render(); return; }
        const img = new Image(), url = URL.createObjectURL(file); img.onload = () => { const s = 256, c = document.createElement("canvas"); c.width = c.height = s; const k = Math.max(s / img.width, s / img.height), w = img.width * k, h = img.height * k; c.getContext("2d").drawImage(img, (s - w) / 2, (s - h) / 2, w, h); PF.draft.avatar = c.toDataURL("image/jpeg", .85); delete PF.err.avatar; URL.revokeObjectURL(url); X.render(); }; img.onerror = () => { PF.err.avatar = "تعذر قراءة الصورة."; X.render(); }; img.src = url; return; }
      const fl = ev.target.closest("[data-plat-file]"); if (!fl || !fl.files[0] || !P.form) return; const file = fl.files[0];
      if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type) || file.size > 2 * 1048576) { P.errs.logo = "الشعار PNG/JPG/WebP/SVG وأقل من ٢ ميجا."; X.render(); return; }
      const rd = new FileReader(); rd.onload = () => { P.form.logo = rd.result; delete P.errs.logo; X.render(); }; rd.readAsDataURL(file);
    });
  }
  return { init, companiesView, usersView, platformPage, profilePage, gate, personaBox, ROLES };
})();
