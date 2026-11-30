/* إدارة الخدمات (أدمن): إضافة، تعديل، حذف، اختيار أيقونة. بيانات تجريبية بتتحفظ في المتصفح بس. */
const SVA = (() => {
  let X;
  const KEY = ck("er-services-v1"), PAGE = 6;
  const ICONS = ["droplet", "spa", "hand-holding-heart", "hands", "heart-pulse", "dumbbell", "person-running", "person-walking", "leaf", "fire", "snowflake", "sun", "bed", "house-medical", "stethoscope", "user-doctor", "suitcase-medical", "notes-medical", "star", "gem", "crown", "gift", "bolt", "child"];
  const S = { form: null, errs: {}, page: 1, q: "" };
  { const v = LS.get(KEY, null); const base = Array.isArray(v) ? v : CO_ID === "er" ? null : CO_ID === "nile" ? NILE_SERVICES : []; if (base) { SERVICES.length = 0; base.forEach((x) => SERVICES.push(x)); } enrichEn(); }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(SERVICES)); } catch (e) { /* quota */ } };
  const ic = (n) => X.ic(n), esc = (s) => X.esc(s), num = (n) => X.num(n);
  const blank = () => ({ id: null, name: "", nameEn: "", descEn: "", cat: Object.keys(X.CAT)[0], dur: 30, price: 300, desc: "", icon: "droplet", img: "" });

  /* ترقيم الصفحات: مستخدم هنا وفي صفحة الخدمات العامة */
  function pager(page, total, attr, size = PAGE) {
    const n = Math.max(1, Math.ceil(total / size)); if (n < 2) return "";
    const b = (p, l, cur, dis, label) => `<button class="pg${cur ? " on" : ""}" ${attr}="${p}" ${cur ? 'aria-current="page"' : ""} ${dis ? "disabled" : ""} ${label ? `aria-label="${label}"` : ""}>${l}</button>`;
    let pages = Array.from({ length: n }, (_, i) => i + 1);
    if (n > 7) pages = pages.filter((p) => p === 1 || p === n || Math.abs(p - page) <= 1);
    const out = []; pages.forEach((p, i) => { if (i && p - pages[i - 1] > 1) out.push(`<span class="pg-gap" aria-hidden="true">…</span>`); out.push(b(p, num(p), p === page)); });
    return `<nav class="pager" aria-label="الصفحات">${b(page - 1, ic("chevron-right"), false, page <= 1, "الصفحة السابقة")}<span class="pg-list">${out.join("")}</span><span class="pg-compact" aria-hidden="true">${num(page)} من ${num(n)}</span>${b(page + 1, ic("chevron-left"), false, page >= n, "الصفحة التالية")}</nav>`;
  }

  const row = (s) => `<article class="card sva-row"><div class="simgw">${X.svcImg(s, 52)}</div>
    <div class="sva-id"><b>${esc(s.name)}</b><div class="meta"><span class="tag mute">${esc(X.CAT[s.cat] || "أخرى")}</span><span>${ic("clock")} ${num(s.dur)} دقيقة</span><span class="price">${X.money(s.price)}</span></div></div>
    <div class="row sva-act"><button class="btn sm sec" data-sva="edit" data-v="${s.id}">${ic("pen")}تعديل</button><button class="btn sm ghost danger-t" data-sva="del" data-v="${s.id}" aria-label="حذف ${esc(s.name)}">${ic("trash")}</button></div></article>`;

  const fld = (id, label, inner, err, hint) => `<div class="fld ${err ? "bad" : ""}"><label for="${id}">${label}</label>${inner}${hint ? `<small class="muted">${hint}</small>` : ""}<div class="msg">${err ? ic("circle-exclamation") + esc(err) : ""}</div></div>`;
  function formView() {
    const f = S.form, e = S.errs; if (!f) return "";
    return `<div class="card comp sva-form"><div class="row" style="justify-content:space-between"><h3>${f.id ? "تعديل خدمة" : "خدمة جديدة"}</h3><button class="btn sm ghost" data-sva="cancel">${ic("xmark")}إلغاء</button></div>
      ${fld("sv-name", "اسم الخدمة", `<input id="sv-name" class="inp" data-sva-f="name" value="${esc(f.name)}" maxlength="60" placeholder="مثال: حجامة الظهر">`, e.name)}
      ${fld("sv-nameen", "الاسم بالإنجليزي <span class='opt-l'>(اختياري)</span>", `<input id="sv-nameen" class="inp" dir="ltr" data-sva-f="nameEn" value="${esc(f.nameEn || "")}" maxlength="60" placeholder="e.g. Back cupping">`, null, "بيظهر في النسخة الإنجليزية من الموقع. لو فاضي، بيظهر الاسم العربي.")}
      <div class="cgrid2">${fld("sv-cat", "التصنيف", `<select id="sv-cat" class="inp" data-sva-f="cat">${Object.entries(X.CAT).map(([k, l]) => `<option value="${k}" ${f.cat === k ? "selected" : ""}>${l}</option>`).join("")}</select>`)}
      ${fld("sv-dur", "المدة (بالدقيقة)", `<input id="sv-dur" class="inp" inputmode="numeric" data-sva-f="dur" value="${esc(f.dur)}">`, e.dur)}</div>
      ${fld("sv-price", "السعر (ج.م)", `<input id="sv-price" class="inp" inputmode="numeric" data-sva-f="price" value="${esc(f.price)}">`, e.price)}
      ${fld("sv-desc", "الوصف", `<textarea id="sv-desc" class="inp" rows="3" maxlength="400" data-sva-f="desc" placeholder="سطرين عن الجلسة وفايدتها">${esc(f.desc)}</textarea>`, null, "من غير وعود علاجية أو نتايج مضمونة.")}
      ${fld("sv-descen", "الوصف بالإنجليزي <span class='opt-l'>(اختياري)</span>", `<textarea id="sv-descen" class="inp" dir="ltr" rows="2" maxlength="400" data-sva-f="descEn">${esc(f.descEn || "")}</textarea>`)}
      <div class="fld"><span class="lbl-i">الأيقونة</span><div class="ipick" role="radiogroup" aria-label="اختيار الأيقونة">${f.img ? `<button type="button" class="ipo ${!f.icon ? "on" : ""}" role="radio" aria-checked="${!f.icon}" data-sva="icon" data-v="" aria-label="صورة الخدمة الحالية"><img src="${esc(f.img)}" alt="" width="30" height="30"></button>` : ""}${ICONS.map((i) => `<button type="button" class="ipo ${f.icon === i ? "on" : ""}" role="radio" aria-checked="${f.icon === i}" data-sva="icon" data-v="${i}" aria-label="${i}">${ic(i)}</button>`).join("")}</div></div>
      <div class="sva-prev"><span class="muted">المعاينة</span>${X.svcCard({ ...f, id: f.id || 0, name: f.name || "اسم الخدمة", dur: +f.dur || 0, price: +f.price || 0, desc: f.desc || "وصف الخدمة" })}</div>
      <div class="row"><button class="btn" data-sva="save">${ic("floppy-disk")}${f.id ? "حفظ التعديل" : "إضافة الخدمة"}</button><button class="btn ghost" data-sva="cancel">إلغاء</button></div></div>`;
  }

  function adminView() {
    const q = S.q.trim(), list = SERVICES.filter((s) => !q || s.name.includes(q));
    const pages = Math.max(1, Math.ceil(list.length / 8)); if (S.page > pages) S.page = pages;
    const cur = list.slice((S.page - 1) * 8, S.page * 8);
    return `<div class="stack"><div class="card gtop"><div class="row" style="justify-content:space-between;width:100%"><div><h3>الخدمات</h3><p class="muted">${num(SERVICES.length)} خدمة ظاهرة في الموقع</p></div><button class="btn" data-sva="new">${ic("plus")}إضافة خدمة</button></div></div>
      ${formView()}
      <div class="fld sva-search"><label class="sr" for="sv-q">بحث في الخدمات</label><input id="sv-q" class="inp" type="search" data-sva-q value="${esc(S.q)}" placeholder="ابحث باسم الخدمة"></div>
      ${cur.length ? `<div class="sva-list">${cur.map(row).join("")}</div>${pager(S.page, list.length, "data-sva-pg", 8)}` : X.stateBox("", "box-open", q ? "مفيش نتايج" : "مفيش خدمات", q ? "جرّب اسم تاني." : "اضغط «إضافة خدمة» عشان تبدأ.")}</div>`;
  }
  function validate(f) {
    const e = {}; if (f.name.trim().length < 2) e.name = "اكتب اسم الخدمة (حرفين على الأقل)";
    const d = Number(f.dur); if (!Number.isInteger(d) || d < 5 || d > 480) e.dur = "المدة من ٥ لحد ٤٨٠ دقيقة";
    const p = Number(f.price); if (f.price === "" || !Number.isFinite(p) || p < 0 || p > 100000) e.price = "اكتب سعر صحيح";
    return e;
  }
  function act(a, v) {
    switch (a) {
      case "new": S.form = blank(); S.errs = {}; X.render(); document.querySelector(".sva-form")?.scrollIntoView({ block: "center" }); break;
      case "edit": { const s = SERVICES.find((x) => x.id === +v); S.form = { id: s.id, name: s.name, nameEn: s.nameEn || "", descEn: s.descEn || "", cat: s.cat, dur: s.dur, price: s.price, desc: s.desc || "", icon: s.icon || (s.img ? "" : "droplet"), img: s.img || "" }; S.errs = {}; X.render(); document.querySelector(".sva-form")?.scrollIntoView({ block: "center" }); break; }
      case "cancel": S.form = null; S.errs = {}; X.render(); break;
      case "icon": S.form.icon = v; X.render(); break;
      case "save": {
        const f = S.form; S.errs = validate(f); if (Object.keys(S.errs).length) { X.render(); X.toast("في بيانات محتاجة تتصلح", "err"); return; }
        const o = { name: f.name.trim(), nameEn: (f.nameEn || "").trim(), descEn: (f.descEn || "").trim(), cat: f.cat, dur: +f.dur, price: +f.price, desc: f.desc.trim(), icon: f.icon || "", img: f.img || "" };
        if (f.id) { Object.assign(SERVICES.find((x) => x.id === f.id), o); X.toast("اتحفظ التعديل"); }
        else { SERVICES.unshift({ id: Math.max(0, ...SERVICES.map((x) => x.id)) + 1, rawName: o.name, ...o }); S.page = 1; X.toast("اتضافت الخدمة وظهرت في الموقع"); }
        persist(); S.form = null; X.render(); break; }
      case "del": { const s = SERVICES.find((x) => x.id === +v); X.sheet(`<h3>حذف الخدمة؟</h3><p>«${esc(s.name)}» هتتشال من الموقع ومن صفحة الحجز. الحجوزات القديمة مش هتتأثر.</p><div class="row"><button class="btn danger" data-sva="delyes" data-v="${s.id}">${ic("trash")}احذف</button><button class="btn sec" data-a="closesheet">إلغاء</button></div>`); break; }
      case "delyes": { const i = SERVICES.findIndex((x) => x.id === +v); if (i >= 0) SERVICES.splice(i, 1); persist(); X.closeSheet(); X.render(); X.toast("اتحذفت الخدمة"); break; }
    }
  }
  function init(ctx) {
    X = ctx;
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sva]"); if (b) { act(b.dataset.sva, b.dataset.v); return; }
      const p = e.target.closest("[data-sva-pg]"); if (p && !p.disabled) { S.page = +p.dataset.svaPg; X.render(); document.querySelector(".sva-list")?.scrollIntoView({ block: "start" }); }
    });
    document.addEventListener("input", (e) => {
      const f = e.target.closest("[data-sva-f]"); if (f && S.form) { S.form[f.dataset.svaF] = f.value; if (S.errs[f.dataset.svaF]) delete S.errs[f.dataset.svaF]; const pv = document.querySelector(".sva-prev .svc"); if (pv) { const k = f.dataset.svaF; if (k === "name") pv.querySelector("h3 a").textContent = f.value || "اسم الخدمة"; if (k === "price") pv.querySelector(".price").textContent = X.money(+f.value || 0); } return; }
      const q = e.target.closest("[data-sva-q]"); if (q) { S.q = q.value; S.page = 1; const pos = q.selectionStart; X.render(); const n = document.getElementById("sv-q"); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
    });
    document.addEventListener("change", (e) => { const f = e.target.closest("select[data-sva-f]"); if (f && S.form) { S.form[f.dataset.svaF] = f.value; X.render(); } });
  }
  return { init, adminView, pager, PAGE };
})();
