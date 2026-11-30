/* معرض الأعمال: لوحة الأدمن + الصفحة العامة. الصور التجريبية مرسومة بالكود وعليها كلمة «نموذج»، مش مرضى حقيقيين. */
const GAL = (() => {
  let X;
  const MAX_MB = 5, MAX_N = 40, OK = /^image\/(jpeg|png|webp)$/;
  const sample = (h, label, tone = 0) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='hsl(${h},${38 + tone}%,${80 - tone}%)'/><stop offset='1' stop-color='hsl(${h + 20},${44 + tone}%,${60 - tone}%)'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/><circle cx='400' cy='250' r='120' fill='rgba(255,255,255,.35)'/><path d='M180 600 Q400 330 620 600Z' fill='rgba(255,255,255,.3)'/><text x='400' y='560' text-anchor='middle' font-size='30' font-family='sans-serif' fill='rgba(6,35,82,.55)'>${label}</text></svg>`);
  const seed = () => [
    { id: 1, type: "ba", before: sample(20, "نموذج · قبل", 6), after: sample(150, "نموذج · بعد"), caption: "جلسة حجامة للظهر والكتف", service: "cupping", desc: "بعد ٣ جلسات خلال أسبوعين.", consent: true, pub: true },
    { id: 2, type: "one", img: sample(200, "نموذج"), caption: "تجهيز الجلسة بأدوات معقمة", service: "cupping", desc: "أدوات تُستخدم لمرة واحدة.", consent: true, pub: true },
    { id: 3, type: "one", img: sample(160, "نموذج"), caption: "مساج علاجي للعضلات", service: "massage", desc: "", consent: true, pub: true },
    { id: 4, type: "ba", before: sample(10, "نموذج · قبل", 6), after: sample(170, "نموذج · بعد"), caption: "ريكافري بعد التمرين", service: "recovery", desc: "جلسة واحدة ٦٠ دقيقة.", consent: true, pub: true },
    { id: 5, type: "one", img: sample(210, "نموذج"), caption: "غرفة الجلسات", service: "other", desc: "", consent: true, pub: true },
    { id: 6, type: "one", img: sample(30, "نموذج"), caption: "حالة جديدة", service: "massage", desc: "", consent: false, pub: false },
  ];
  const G = { items: seed(), up: [], lb: null, filter: "all", uid: 100, drag: false };
  const pubs = () => G.items.filter((i) => i.pub);
  const ic = (n) => X.ic(n), esc = (s) => X.esc(s);
  const cover = (i) => (i.type === "ba" ? i.after : i.img);
  const thumb = (i, cls = "") => i.type === "ba"
    ? `<div class="gimg ba ${cls}"><div><img src="${i.before || ""}" alt="" loading="lazy" decoding="async"><span>قبل</span></div><div><img src="${i.after || ""}" alt="" loading="lazy" decoding="async"><span>بعد</span></div></div>`
    : `<div class="gimg ${cls}"><img src="${i.img || ""}" alt="${esc(i.caption)}" loading="lazy" decoding="async"></div>`;
  const svcName = (k) => X.CAT[k] || "أخرى";

  /* ───── الموقع العام ───── */
  function card(i) {
    return `<button class="gcard" data-gal="open" data-v="${i.id}" aria-label="افتح: ${esc(i.caption || "صورة")}">${thumb(i)}<span class="gcap"><b>${esc(i.caption || "بدون عنوان")}</b><small>${esc(svcName(i.service))}${i.type === "ba" ? " · قبل وبعد" : ""}</small></span></button>`;
  }
  const note = () => `<p class="gnote">${ic("shield-halved")}<span>الصور منشورة بموافقة أصحابها. النتائج بتختلف من شخص للتاني ومش ضمان لنتيجة معينة.</span></p>`;
  function teaser() {
    const l = pubs().slice(0, 4); if (!l.length) return "";
    return `<section class="sect" style="padding-top:8px"><div class="row" style="justify-content:space-between"><h2>من أعمالنا</h2><a class="btn sm ghost" href="#/gallery">كل الأعمال (${X.num(pubs().length)}) ${ic("chevron-left")}</a></div><div class="ggrid tz">${l.map(card).join("")}</div></section>`;
  }
  function publicPage(r) {
    const all = pubs(), st = r.params.get("state");
    const f = G.filter, list = f === "all" ? all : all.filter((i) => i.service === f);
    const cats = [...new Set(all.map((i) => i.service))];
    let body;
    if (st === "loading") body = `<div class="ggrid">${Array.from({ length: 6 }, () => `<div class="gcard sk"></div>`).join("")}</div>`;
    else if (!all.length || st === "empty") body = X.stateBox("", "images", "المعرض قيد التجهيز", "هنضيف قريباً صور من أعمالنا. تقدر تحجز جلستك وتشوف الخدمات في الأثناء.", `<a class="btn" href="#/services">شوف الخدمات</a>`);
    else body = `<div class="chips" role="group" aria-label="تصفية">${[["all", "الكل"], ...cats.map((c) => [c, svcName(c)])].map(([k, l]) => `<button class="fbtn" data-gal="filter" data-v="${k}" aria-pressed="${f === k}">${l}</button>`).join("")}</div><div class="ggrid" style="margin-top:18px">${list.map(card).join("")}</div>${note()}`;
    return `<div class="wrap"><div class="gh"><h1>معرض الأعمال</h1><p class="muted">حالات حقيقية من جلساتنا، بموافقة أصحابها.</p></div>${body}</div>`;
  }
  function lightbox(id) {
    const list = pubs(), idx = list.findIndex((x) => x.id === id), i = list[idx]; if (!i) return "";
    G.lb = id;
    const media = i.type === "ba" ? `<div class="lbm ba"><figure><img src="${i.before}" alt="قبل"><figcaption>قبل</figcaption></figure><figure><img src="${i.after}" alt="بعد"><figcaption>بعد</figcaption></figure></div>` : `<div class="lbm"><figure><img src="${i.img}" alt="${esc(i.caption)}"></figure></div>`;
    return `<div class="lb" role="dialog" aria-modal="true" aria-label="${esc(i.caption)}" data-gal="close"><div class="lbin" data-stop>
      <button class="lbx" data-gal="close" aria-label="إغلاق">${ic("xmark")}</button>${media}
      <div class="lbt"><div><h3>${esc(i.caption)}</h3><span class="tag mute">${esc(svcName(i.service))}</span>${i.desc ? `<p class="muted">${esc(i.desc)}</p>` : ""}</div>
      <div class="lbn"><button class="btn sm sec" data-gal="nav" data-v="${list[(idx + 1) % list.length].id}" ${list.length < 2 ? "disabled" : ""} aria-label="التالي">${ic("chevron-right")}</button><span class="muted">${X.num(idx + 1)} / ${X.num(list.length)}</span><button class="btn sm sec" data-gal="nav" data-v="${list[(idx - 1 + list.length) % list.length].id}" ${list.length < 2 ? "disabled" : ""} aria-label="السابق">${ic("chevron-left")}</button></div></div>${note()}</div></div>`;
  }

  /* ───── الأدمن ───── */
  const Q = () => G.up;
  function adminView(r) {
    const st = r.params.get("state");
    let items = G.items, up = Q();
    if (st === "empty") { items = []; up = []; }
    if (st === "uploading") up = [{ id: "u1", name: "IMG_2041.jpg", pct: 46, state: "up" }, { id: "u2", name: "IMG_2042.jpg", pct: 78, state: "up" }, { id: "u3", name: "before-1.png", pct: 12, state: "up" }];
    if (st === "failed") up = [{ id: "f1", name: "scan.heic", state: "err", msg: "نوع الملف غير مدعوم. استخدم JPG أو PNG أو WebP." }, { id: "f2", name: "IMG_9981.jpg", state: "err", msg: "حجم الصورة ٨٫٢ ميجا، الحد الأقصى ٥ ميجا." }];
    const np = items.filter((i) => i.pub).length;
    const drop = `<label class="drop ${G.drag ? "over" : ""}" id="gdrop" for="gfiles" tabindex="0"><span class="di">${ic("cloud-arrow-up")}</span><b>اسحب الصور هنا أو اضغط للاختيار</b><span class="muted">JPG أو PNG أو WebP · لحد ${MAX_MB} ميجا للصورة · لحد ${MAX_N} صورة</span></label><input id="gfiles" data-gal-file type="file" multiple accept="image/jpeg,image/png,image/webp" hidden>`;
    const upl = up.length ? `<div class="card upl"><h3>رفع الصور</h3>${up.map((u) => `<div class="urow ${u.state}"><span class="ui">${ic(u.state === "err" ? "circle-exclamation" : u.state === "done" ? "circle-check" : "image")}</span><div class="ut"><b dir="ltr">${esc(u.name)}</b>${u.state === "up" ? `<div class="pbar" role="progressbar" aria-valuenow="${u.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${u.pct}%"></i></div><small class="muted">جاري الرفع ${X.num(Math.round(u.pct))}٪</small>` : u.state === "err" ? `<small class="errt">${esc(u.msg)}</small>` : `<small class="muted">تم الرفع</small>`}</div>${u.state === "err" ? `<button class="btn sm sec" data-gal="uprm" data-v="${u.id}">${ic("xmark")}إخفاء</button>` : ""}</div>`).join("")}</div>` : "";
    let list;
    if (!items.length) list = X.stateBox("", "images", "لسه مفيش صور في المعرض", `ارفع صور حقيقية من شغلك: قبل وبعد الجلسة، أو غرفة الجلسات والأدوات. صور وجه المريض أو أي علامة تعرّف محتاجة موافقة كتابية. الصورة مش هتظهر في الموقع غير بعد ما تأكد الموافقة وتنشرها.`, `<label class="btn" for="gfiles">${ic("upload")}ارفع أول صورة</label>`);
    else list = `<div class="gadm">${items.map((i, n) => item(i, n, items.length)).join("")}</div>`;
    return `<div class="stack">
      <div class="card ginfo"><div class="row" style="justify-content:space-between"><div><h3>معرض الأعمال</h3><p class="muted">${X.num(items.length)} صورة · ${X.num(np)} منشورة · ${X.num(items.length - np)} مسودة</p></div><div class="row"><button class="btn sec" data-gal="addba">${ic("code-compare")}إضافة قبل وبعد</button><a class="btn ghost" href="#/gallery" target="_blank" rel="noopener">${ic("arrow-up-right-from-square")}شوفه في الموقع</a></div></div></div>
      <div class="notice warn consent-n">${ic("user-shield")}<span><b>موافقة المريض قبل النشر.</b> مينفعش تنشر أي صورة لشخص من غير موافقته الصريحة. ظلل خانة الموافقة في كل صورة، وبعدها بس هيتفتح زر النشر.</span></div>
      ${drop}${upl}${list}</div>`;
  }
  function item(i, n, total) {
    const slots = i.type === "ba" && (!i.before || !i.after);
    const media = i.type === "ba"
      ? `<div class="gimg ba">${["before", "after"].map((k) => i[k] ? `<div><img src="${i[k]}" alt="" loading="lazy"><span>${k === "before" ? "قبل" : "بعد"}</span></div>` : `<label class="slot-up" for="gs-${i.id}-${k}"><i class="fa-solid fa-plus"></i><span>صورة ${k === "before" ? "قبل" : "بعد"}</span><input id="gs-${i.id}-${k}" data-gal-slot="${i.id}:${k}" type="file" accept="image/jpeg,image/png,image/webp" hidden></label>`).join("")}</div>`
      : `<div class="gimg"><img src="${i.img}" alt="" loading="lazy"></div>`;
    const can = i.consent && !slots;
    return `<article class="card gi ${i.pub ? "pub" : ""}" data-id="${i.id}">
      <div class="gm">${media}<span class="tag ${i.pub ? "ok" : "mute"}">${i.pub ? "منشورة" : "مسودة"}</span>${i.type === "ba" ? `<span class="tag mute">قبل وبعد</span>` : ""}</div>
      <div class="gf"><div class="fld"><label for="c${i.id}">العنوان</label><input id="c${i.id}" class="inp" data-gal-f="${i.id}:caption" value="${esc(i.caption)}" maxlength="80" placeholder="مثال: جلسة حجامة للظهر"></div>
      <div class="fld"><label for="s${i.id}">نوع الخدمة <span class="opt-l">(اختياري)</span></label><select id="s${i.id}" class="inp" data-gal-f="${i.id}:service">${Object.entries(X.CAT).map(([k, l]) => `<option value="${k}" ${i.service === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="fld"><label for="d${i.id}">وصف قصير <span class="opt-l">(اختياري)</span></label><textarea id="d${i.id}" class="inp" rows="2" maxlength="140" data-gal-f="${i.id}:desc">${esc(i.desc)}</textarea></div>
      <label class="consent ${i.consent ? "on" : ""}"><input type="checkbox" data-gal-c="${i.id}" ${i.consent ? "checked" : ""}><span>${ic("user-shield")}<b>المريض وافق كتابياً على نشر الصورة</b><small class="muted">لازم تحتفظ بالموافقة عندك. من غيرها مينفعش النشر.</small></span></label>
      <div class="gbar"><div class="row" style="gap:8px"><button class="btn sm sec" data-gal="up" data-v="${i.id}" ${n === 0 ? "disabled" : ""} aria-label="لفوق">${ic("arrow-up")}</button><button class="btn sm sec" data-gal="down" data-v="${i.id}" ${n === total - 1 ? "disabled" : ""} aria-label="لتحت">${ic("arrow-down")}</button><span class="muted ord">ترتيب ${X.num(n + 1)}</span></div>
      <div class="row" style="gap:8px"><button class="btn sm ${i.pub ? "sec" : ""}" data-gal="pub" data-v="${i.id}" ${!i.pub && !can ? 'aria-disabled="true"' : ""}>${ic(i.pub ? "eye-slash" : "eye")}${i.pub ? "إلغاء النشر" : "نشر"}</button><button class="btn sm ghost danger-t" data-gal="del" data-v="${i.id}" aria-label="حذف">${ic("trash")}</button></div></div>
      ${!i.pub && !can ? `<p class="hint warn-t">${ic("circle-info")} ${slots ? "ارفع صورة «قبل» و«بعد» الأول." : "أكد موافقة المريض الأول عشان تقدر تنشر."}</p>` : ""}</div></article>`;
  }

  /* ───── رفع ───── */
  function startUpload(files) {
    const left = MAX_N - G.items.length;
    [...files].forEach((f, k) => {
      const id = "u" + ++G.uid;
      if (!OK.test(f.type)) return G.up.push({ id, name: f.name, state: "err", msg: "نوع الملف غير مدعوم. استخدم JPG أو PNG أو WebP." });
      if (f.size > MAX_MB * 1048576) return G.up.push({ id, name: f.name, state: "err", msg: `حجم الصورة ${(f.size / 1048576).toFixed(1)} ميجا، الحد الأقصى ${MAX_MB} ميجا.`.replace(/\d/g, (d) => X.num(d)) });
      if (k >= left) return G.up.push({ id, name: f.name, state: "err", msg: `وصلت للحد الأقصى (${MAX_N} صورة).`.replace(/\d/g, (d) => X.num(d)) });
      const u = { id, name: f.name, pct: 4, state: "up" }; G.up.push(u);
      const rd = new FileReader(); rd.onload = () => {
        const t = setInterval(() => { u.pct = Math.min(100, u.pct + 12 + Math.random() * 16); if (u.pct >= 100) { clearInterval(t); u.state = "done"; G.items.unshift({ id: ++G.uid, type: "one", img: rd.result, caption: f.name.replace(/\.[^.]+$/, ""), service: "other", desc: "", consent: false, pub: false }); setTimeout(() => { G.up = G.up.filter((x) => x !== u); X.render(); }, 900); } X.render(); }, 220);
      }; rd.readAsDataURL(f);
    });
    X.render();
  }
  function byId(id) { return G.items.find((x) => x.id === +id); }
  function move(id, d) { const n = G.items.findIndex((x) => x.id === +id), m = n + d; if (m < 0 || m >= G.items.length) return; [G.items[n], G.items[m]] = [G.items[m], G.items[n]]; X.render(); }
  function act(a, v) {
    switch (a) {
      case "open": document.getElementById("lbhost").innerHTML = lightbox(+v); document.querySelector(".lbx")?.focus(); break;
      case "close": document.getElementById("lbhost").innerHTML = ""; G.lb = null; break;
      case "nav": document.getElementById("lbhost").innerHTML = lightbox(+v); break;
      case "filter": G.filter = v; X.render(); break;
      case "up": move(v, -1); break;
      case "down": move(v, 1); break;
      case "uprm": G.up = G.up.filter((u) => u.id !== v); X.render(); break;
      case "addba": G.items.unshift({ id: ++G.uid, type: "ba", before: "", after: "", caption: "", service: "cupping", desc: "", consent: false, pub: false }); X.render(); break;
      case "pub": { const i = byId(v); if (i.pub) { i.pub = false; X.toast("اتشالت من الموقع"); } else if (!i.consent) { X.toast("أكد موافقة المريض الأول", "err"); } else if (i.type === "ba" && !(i.before && i.after)) { X.toast("ناقص صورة قبل أو بعد", "err"); } else { i.pub = true; X.toast("اتنشرت في الموقع"); } X.render(); break; }
      case "del": { const i = byId(v); X.sheet(`<h3>حذف الصورة؟</h3><p>${esc(i.caption || "صورة بدون عنوان")} هتتحذف نهائياً وتختفي من الموقع.</p><div class="row"><button class="btn danger" data-gal="delyes" data-v="${v}">${ic("trash")}احذف</button><button class="btn ghost" data-a="closesheet">إلغاء</button></div>`); break; }
      case "delyes": G.items = G.items.filter((x) => x.id !== +v); X.closeSheet(); X.render(); X.toast("اتحذفت الصورة"); break;
    }
  }
  function init(ctx) {
    X = ctx;
    document.addEventListener("click", (e) => { const el = e.target.closest("[data-gal]"); if (!el) return; if (el.dataset.gal === "close" && e.target.closest("[data-stop]") && !e.target.closest(".lbx")) return; if (el.getAttribute("aria-disabled") === "true") { X.toast(el.dataset.gal === "pub" ? "أكد موافقة المريض الأول" : "غير متاح", "err"); return; } act(el.dataset.gal, el.dataset.v); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && G.lb) act("close"); });
    document.addEventListener("change", (e) => {
      const f = e.target.closest("[data-gal-file]"); if (f) { startUpload(f.files); f.value = ""; return; }
      const s = e.target.closest("[data-gal-slot]"); if (s && s.files[0]) { const [id, k] = s.dataset.galSlot.split(":"), file = s.files[0];
        if (!OK.test(file.type) || file.size > MAX_MB * 1048576) { X.toast("الصورة لازم تكون JPG/PNG/WebP وأقل من ٥ ميجا", "err"); return; }
        const rd = new FileReader(); rd.onload = () => { byId(id)[k] = rd.result; X.render(); }; rd.readAsDataURL(file); return; }
      const c = e.target.closest("[data-gal-c]"); if (c) { const i = byId(c.dataset.galC); i.consent = c.checked; if (!c.checked && i.pub) { i.pub = false; X.toast("اتشالت من الموقع لأن الموافقة اتلغت", "err"); } X.render(); return; }
      const t = e.target.closest("select[data-gal-f]"); if (t) { const [id, k] = t.dataset.galF.split(":"); byId(id)[k] = t.value; }
    });
    document.addEventListener("input", (e) => { const t = e.target.closest("[data-gal-f]"); if (t && t.tagName !== "SELECT") { const [id, k] = t.dataset.galF.split(":"); byId(id)[k] = t.value; } });
    ["dragenter", "dragover"].forEach((n) => document.addEventListener(n, (e) => { const d = e.target.closest?.("#gdrop"); if (d) { e.preventDefault(); d.classList.add("over"); } }));
    document.addEventListener("dragleave", (e) => e.target.closest?.("#gdrop")?.classList.remove("over"));
    document.addEventListener("drop", (e) => { const d = e.target.closest?.("#gdrop"); if (d) { e.preventDefault(); startUpload(e.dataTransfer.files); } });
  }
  return { init, teaser, publicPage, adminView, _G: G };
})();
