/* سابقة الأعمال: ملفات حالات ومشاريع (عنوان، جهة، تاريخ، نبذة، نتيجة، صورة اختيارية). غير معرض الصور: هنا نص منظم وسياق، والصورة اختيارية. */
const WORKS = (() => {
  let X;
  const KEY = ck("er-works-v1"), PUB_PAGE = 6, ADM_PAGE = 6, MAX_MB = 5, OK = /^image\/(jpeg|png|webp)$/;
  const CATS = { team: ["people-group", "فرق ورياضيين"], event: ["flag-checkered", "فعاليات وبطولات"], corp: ["handshake", "شراكات وجهات"], case: ["user-check", "حالات فردية"], course: ["chalkboard-user", "ورش وتدريب"] };
  const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  const seed = () => [
    { id: 1, title: "نموذج: برنامج ريكفري لفريق رياضي", client: "اسم الجهة", date: "2026-10", cat: "team", desc: "جلسات ريكفري ومساج بعد المباريات على مدار موسم. ده نص تجريبي للتصميم، بدّله ببيانات حقيقية.", result: "التزام الفريق بجلسات أسبوعية", img: "", consent: true, pub: true },
    { id: 2, title: "نموذج: تغطية فعالية رياضية", client: "اسم الفعالية", date: "2026-08", cat: "event", desc: "فريق من المركز في ركن الريكفري خلال بطولة. نص تجريبي.", result: "", img: "", consent: true, pub: true },
    { id: 3, title: "نموذج: شراكة مع نادي", client: "اسم النادي", date: "2026-05", cat: "corp", desc: "اتفاق لتقديم جلسات حجامة ومساج لأعضاء النادي. نص تجريبي.", result: "", img: "", consent: true, pub: true },
    { id: 4, title: "نموذج: ورشة عن الاستشفاء العضلي", client: "", date: "2026-02", cat: "course", desc: "ورشة تعريفية عن الاستشفاء وأخطاء التمرين الشائعة. نص تجريبي.", result: "", img: "", consent: true, pub: false },
  ];
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); return Array.isArray(v) ? v : null; } catch (e) { return null; } };
  const W = { items: load() || (CO_ID === "er" ? seed() : []), form: null, errs: {}, page: 1, apage: 1, open: null };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(W.items)); } catch (e) { /* quota */ } };
  const ic = (n) => X.ic(n), esc = (s) => X.esc(s), num = (n) => X.num(n);
  const pubs = () => W.items.filter((w) => w.pub).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const when = (d) => { const [y, m] = (d || "").split("-"); return y ? `${m ? MONTHS[+m - 1] + " " : ""}${num(y)}` : ""; };
  const cname = (k) => (CATS[k] || CATS.case)[1], cico = (k) => (CATS[k] || CATS.case)[0];

  const card = (w) => `<article class="card wk" id="w${w.id}">
    ${w.img ? `<div class="wk-img"><img src="${w.img}" alt="" loading="lazy"></div>` : `<div class="wk-img ph"><span>${ic(cico(w.cat))}</span></div>`}
    <div class="wk-b"><div class="wk-m"><span class="tag mute">${esc(cname(w.cat))}</span><span class="muted">${when(w.date)}</span></div>
    <h3>${esc(w.title)}</h3>${w.client ? `<p class="wk-c">${ic("location-dot")}${esc(w.client)}</p>` : ""}
    <p class="muted wk-d">${esc(w.desc)}</p>${w.result ? `<p class="wk-r">${ic("circle-check")}<span>${esc(w.result)}</span></p>` : ""}</div></article>`;

  function teaser() {
    const l = pubs().slice(0, 3); if (!l.length) return "";
    return `<section class="sect"><div class="sh"><div><h2>سابقة أعمالنا</h2><p class="muted">مشاريع وجهات اشتغلنا معاها</p></div><a class="btn sm ghost" href="#/works">كل السابقة (${num(pubs().length)}) ${ic("chevron-left")}</a></div>${GAL.carH(l.map(card).join(""), l.length, "wkc", "", "wk-grid", "سابقة الأعمال")}</section>`;
  }
  function publicPage(r) {
    const all = pubs(), pages = Math.max(1, Math.ceil(all.length / PUB_PAGE)); if (W.page > pages) W.page = pages;
    const cur = all.slice((W.page - 1) * PUB_PAGE, W.page * PUB_PAGE);
    const body = cur.length ? `<div class="wk-grid wk-page">${cur.map(card).join("")}</div>${SVA.pager(W.page, all.length, "data-wpg", PUB_PAGE)}` : X.stateBox("", "briefcase", "السابقة قيد التجهيز", "هنضيف قريباً مشاريعنا وجهات التعاون.", `<a class="btn" href="#/services">شوف الخدمات</a>`);
    return `<div class="wrap"><div class="gh"><h1>سابقة الأعمال</h1><p class="muted">مشاريع وجهات وفعاليات اشتغلنا فيها.</p></div>${body}</div>`;
  }

  /* ───── الأدمن ───── */
  const fld = (id, label, inner, err, hint) => `<div class="fld ${err ? "bad" : ""}"><label for="${id}">${label}</label>${inner}${hint ? `<small class="muted">${hint}</small>` : ""}<div class="msg">${err ? ic("circle-exclamation") + esc(err) : ""}</div></div>`;
  function formView() {
    const f = W.form, e = W.errs; if (!f) return "";
    const [fy, fm] = (f.date || "").split("-");
    const yrs = Array.from({ length: 12 }, (_, i) => new Date().getFullYear() - i);
    return `<div class="card comp wk-form"><div class="row" style="justify-content:space-between"><h3>${f.id ? "تعديل" : "إضافة"} سابقة أعمال</h3><button class="btn sm ghost" data-wk="cancel">${ic("xmark")}إلغاء</button></div>
      ${fld("wk-t", "العنوان", `<input id="wk-t" class="inp" data-wk-f="title" value="${esc(f.title)}" maxlength="90" placeholder="مثال: برنامج ريكفري لفريق ...">`, e.title)}
      ${fld("wk-c", "الجهة أو المكان <span class='opt-l'>(اختياري)</span>", `<input id="wk-c" class="inp" data-wk-f="client" value="${esc(f.client)}" maxlength="80" placeholder="اسم النادي أو الفعالية">`)}
      <div class="cgrid2">${fld("wk-cat", "النوع", `<select id="wk-cat" class="inp" data-wk-f="cat">${Object.entries(CATS).map(([k, [, l]]) => `<option value="${k}" ${f.cat === k ? "selected" : ""}>${l}</option>`).join("")}</select>`)}
      ${fld("wk-m", "الشهر والسنة", `<div class="row" style="flex-wrap:nowrap"><select id="wk-m" class="inp" data-wk-d="m" aria-label="الشهر">${MONTHS.map((n, i) => `<option value="${String(i + 1).padStart(2, "0")}" ${fm === String(i + 1).padStart(2, "0") ? "selected" : ""}>${n}</option>`).join("")}</select><select class="inp" data-wk-d="y" aria-label="السنة">${yrs.map((y) => `<option ${String(y) === fy ? "selected" : ""}>${y}</option>`).join("")}</select></div>`)}</div>
      ${fld("wk-d", "نبذة", `<textarea id="wk-d" class="inp" rows="4" maxlength="400" data-wk-f="desc" placeholder="إيه اللي عملناه؟">${esc(f.desc)}</textarea>`, e.desc, "من غير وعود علاجية أو نتايج مضمونة.")}
      ${fld("wk-r", "نتيجة أو إنجاز <span class='opt-l'>(اختياري)</span>", `<input id="wk-r" class="inp" data-wk-f="result" value="${esc(f.result)}" maxlength="120" placeholder="مثال: التزام الفريق بجلسات أسبوعية">`)}
      <div class="fld"><span class="lbl-i">صورة <span class="opt-l">(اختياري)</span></span>${f.img ? `<div class="zs" style="max-width:360px"><img src="${f.img}" alt=""><button class="btn sm sec" data-wk="rmimg">${ic("xmark")}إزالة</button></div>` : `<label class="slot-up" for="wk-img" style="max-width:360px;border-radius:var(--r-md)">${ic("plus")}<span>اختار صورة</span><input id="wk-img" type="file" data-wk-file accept="image/jpeg,image/png,image/webp" hidden></label>`}<small class="muted">JPG أو PNG أو WebP · لحد ${num(MAX_MB)} ميجا. من غير صورة بيظهر شكل أيقونة النوع.</small>${e.img ? `<p class="errt">${ic("circle-exclamation")} ${esc(e.img)}</p>` : ""}</div>
      ${f.img ? `<label class="consent ${f.consent ? "on" : ""}"><input type="checkbox" data-wk-cc ${f.consent ? "checked" : ""}><span>${ic("user-shield")}<b>أي شخص ظاهر في الصورة وافق كتابياً على النشر</b><small class="muted">لازم تحتفظ بالموافقة. من غيرها مينفعش تنشر الصورة.</small></span></label>` : ""}
      <label class="consent ${f.pub ? "on" : ""}" style="cursor:pointer"><input type="checkbox" data-wk-pub ${f.pub ? "checked" : ""}><span>${ic("eye")}<b>ينشر في الموقع</b><small class="muted">لو مش متعلّم بيتحفظ كمسودة.</small></span></label>
      <div class="sva-prev"><span class="muted">المعاينة</span>${card({ ...f, id: 0, title: f.title || "عنوان السابقة", desc: f.desc || "نبذة قصيرة" })}</div>
      <div class="row"><button class="btn" data-wk="save">${ic("floppy-disk")}${f.id ? "حفظ" : "إضافة"}</button><button class="btn ghost" data-wk="cancel">إلغاء</button></div></div>`;
  }
  const arow = (w) => `<article class="card sva-row"><div class="simgw"><span class="simg sicon" style="width:52px;height:52px;font-size:22px">${ic(cico(w.cat))}</span></div><div class="sva-id"><b>${esc(w.title)}</b><div class="meta"><span class="tag ${w.pub ? "ok" : "mute"}">${w.pub ? "منشورة" : "مسودة"}</span><span class="tag mute">${esc(cname(w.cat))}</span><span>${when(w.date)}</span>${w.client ? `<span>${esc(w.client)}</span>` : ""}</div></div>
    <div class="row sva-act"><button class="btn sm sec" data-wk="toggle" data-v="${w.id}">${ic(w.pub ? "eye-slash" : "eye")}${w.pub ? "إخفاء" : "نشر"}</button><button class="btn sm sec" data-wk="edit" data-v="${w.id}">${ic("pen")}تعديل</button><button class="btn sm ghost danger-t" data-wk="del" data-v="${w.id}" aria-label="حذف">${ic("trash")}</button></div></article>`;
  function adminView() {
    const pages = Math.max(1, Math.ceil(W.items.length / ADM_PAGE)); if (W.apage > pages) W.apage = pages;
    const cur = W.items.slice((W.apage - 1) * ADM_PAGE, W.apage * ADM_PAGE);
    return `<div class="stack"><div class="card gtop"><div class="row" style="justify-content:space-between;width:100%"><div><h3>سابقة الأعمال</h3><p class="muted">${num(pubs().length)} منشورة · ${num(W.items.length - pubs().length)} مسودة</p></div><div class="row"><a class="btn sm ghost" href="#/works">${ic("arrow-up-right-from-square")}شوفها في الموقع</a><button class="btn" data-wk="new">${ic("plus")}إضافة سابقة</button></div></div></div>
      <div class="notice"><span>${ic("circle-info")}</span><span>الفرق بينها وبين معرض الأعمال: المعرض صور وفيديوهات من الجلسات، أما سابقة الأعمال فهي مشاريع وجهات وفعاليات بتفاصيلها (جهة، تاريخ، نبذة، نتيجة) والصورة اختيارية.</span></div>
      ${formView()}${cur.length ? `<div class="sva-list">${cur.map(arow).join("")}</div>${SVA.pager(W.apage, W.items.length, "data-wapg", ADM_PAGE)}` : X.stateBox("", "briefcase", "مفيش سابقة أعمال", "اضغط «إضافة سابقة» عشان تبدأ.")}</div>`;
  }
  const blank = () => { const d = new Date(); return { id: null, title: "", client: "", cat: "team", date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, desc: "", result: "", img: "", consent: false, pub: false }; };
  function act(a, v) {
    switch (a) {
      case "new": W.form = blank(); W.errs = {}; X.render(); document.querySelector(".wk-form")?.scrollIntoView({ block: "center" }); break;
      case "edit": W.form = { ...W.items.find((x) => x.id === +v) }; W.errs = {}; X.render(); document.querySelector(".wk-form")?.scrollIntoView({ block: "center" }); break;
      case "cancel": W.form = null; W.errs = {}; X.render(); break;
      case "rmimg": W.form.img = ""; W.form.consent = false; X.render(); break;
      case "toggle": { const w = W.items.find((x) => x.id === +v); if (!w.pub && w.img && !w.consent) { X.toast("أكد موافقة صاحب الصورة الأول (من التعديل)", "err"); return; } w.pub = !w.pub; persist(); X.render(); X.toast(w.pub ? "اتنشرت في الموقع" : "اتشالت من الموقع"); break; }
      case "save": {
        const f = W.form, e = {}; if (f.title.trim().length < 3) e.title = "اكتب عنوان (٣ حروف على الأقل)"; if (f.desc.trim().length < 10) e.desc = "اكتب نبذة (١٠ حروف على الأقل)";
        if (f.pub && f.img && !f.consent) e.img = "أكد موافقة صاحب الصورة أو شيل علامة النشر.";
        W.errs = e; if (Object.keys(e).length) { X.render(); X.toast("في بيانات محتاجة تتصلح", "err"); return; }
        const o = { title: f.title.trim(), client: f.client.trim(), cat: f.cat, date: f.date, desc: f.desc.trim(), result: f.result.trim(), img: f.img, consent: !!f.consent, pub: !!f.pub };
        if (f.id) Object.assign(W.items.find((x) => x.id === f.id), o); else { W.items.unshift({ id: Math.max(0, ...W.items.map((x) => x.id)) + 1, ...o }); W.apage = 1; }
        persist(); W.form = null; X.render(); X.toast(o.pub ? "اتحفظت واتنشرت" : "اتحفظت كمسودة"); break; }
      case "del": { const w = W.items.find((x) => x.id === +v); X.sheet(`<h3>حذف السابقة؟</h3><p>«${esc(w.title)}» هتتحذف نهائياً وتختفي من الموقع.</p><div class="row"><button class="btn danger" data-wk="delyes" data-v="${w.id}">${ic("trash")}احذف</button><button class="btn sec" data-a="closesheet">إلغاء</button></div>`); break; }
      case "delyes": W.items = W.items.filter((x) => x.id !== +v); persist(); X.closeSheet(); X.render(); X.toast("اتحذفت"); break;
    }
  }
  function init(ctx) {
    X = ctx;
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-wk]"); if (b) { act(b.dataset.wk, b.dataset.v); return; }
      const p = e.target.closest("[data-wpg]"); if (p && !p.disabled) { W.page = +p.dataset.wpg; X.render(); document.querySelector(".wk-page")?.scrollIntoView({ block: "start" }); return; }
      const q = e.target.closest("[data-wapg]"); if (q && !q.disabled) { W.apage = +q.dataset.wapg; X.render(); document.querySelector(".sva-list")?.scrollIntoView({ block: "start" }); }
    });
    document.addEventListener("input", (e) => { const f = e.target.closest("[data-wk-f]"); if (f && W.form && f.tagName !== "SELECT") { W.form[f.dataset.wkF] = f.value; delete W.errs[f.dataset.wkF]; } });
    document.addEventListener("change", (e) => {
      const s = e.target.closest("select[data-wk-f]"); if (s && W.form) { W.form[s.dataset.wkF] = s.value; X.render(); return; }
      const d = e.target.closest("[data-wk-d]"); if (d && W.form) { let [y, m] = W.form.date.split("-"); if (d.dataset.wkD === "y") y = d.value; else m = d.value; W.form.date = `${y}-${m}`; X.render(); return; }
      const cc = e.target.closest("[data-wk-cc]"); if (cc && W.form) { W.form.consent = cc.checked; X.render(); return; }
      const pb = e.target.closest("[data-wk-pub]"); if (pb && W.form) { W.form.pub = pb.checked; X.render(); return; }
      const fl = e.target.closest("[data-wk-file]"); if (fl && fl.files[0] && W.form) { const file = fl.files[0]; if (!OK.test(file.type) || file.size > MAX_MB * 1048576) { W.errs.img = "الصورة لازم تكون JPG/PNG/WebP وأقل من ٥ ميجا."; X.render(); return; } const rd = new FileReader(); rd.onload = () => { W.form.img = rd.result; delete W.errs.img; X.render(); }; rd.readAsDataURL(file); }
    });
  }
  return { init, teaser, publicPage, adminView };
})();
