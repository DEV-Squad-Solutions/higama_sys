/* معرض الأعمال: لوحة الأدمن + الصفحة العامة. الصور التجريبية مرسومة بالكود وعليها كلمة «نموذج»، مش مرضى حقيقيين. */
const GAL = (() => {
  let X;
  const MAX_MB = 5, MAX_N = 40, MAX_VMB = 50, MAX_VSEC = 120, OK = /^image\/(jpeg|png|webp)$/, OKV = /^video\/(mp4|webm|quicktime)$/;
  const TYPES = { one: ["image", "صورة", "صورة واحدة من الشغل"], ba: ["code-compare", "قبل وبعد", "صورتين جنب بعض لنتيجة الجلسة"], video: ["circle-play", "فيديو", "مقطع قصير (mp4 أو webm أو mov)"] };
  const sample = (h, label, tone = 0) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='hsl(${h},${38 + tone}%,${80 - tone}%)'/><stop offset='1' stop-color='hsl(${h + 20},${44 + tone}%,${60 - tone}%)'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/><circle cx='400' cy='250' r='120' fill='rgba(255,255,255,.35)'/><path d='M180 600 Q400 330 620 600Z' fill='rgba(255,255,255,.3)'/><text x='400' y='560' text-anchor='middle' font-size='30' font-family='sans-serif' fill='rgba(31,42,54,.55)'>${label}</text></svg>`);
  const seed = () => [
    { id: 1, type: "ba", before: sample(20, "نموذج · قبل", 6), after: sample(150, "نموذج · بعد"), caption: "جلسة حجامة للظهر والكتف", service: "cupping", desc: "بعد ٣ جلسات خلال أسبوعين.", consent: true, pub: true },
    { id: 2, type: "one", img: sample(200, "نموذج"), caption: "تجهيز الجلسة بأدوات معقمة", service: "cupping", desc: "أدوات تُستخدم لمرة واحدة.", consent: true, pub: true },
    { id: 3, type: "one", img: sample(160, "نموذج"), caption: "مساج علاجي للعضلات", service: "massage", desc: "", consent: true, pub: true },
    { id: 4, type: "ba", before: sample(10, "نموذج · قبل", 6), after: sample(170, "نموذج · بعد"), caption: "ريكافري بعد التمرين", service: "recovery", desc: "جلسة واحدة ٦٠ دقيقة.", consent: true, pub: true },
    { id: 5, type: "one", img: sample(210, "نموذج"), caption: "غرفة الجلسات", service: "other", desc: "", consent: true, pub: true },
    { id: 7, type: "video", video: "assets/sample/demo.mp4", poster: "assets/sample/demo-poster.jpg", dur: 6, caption: "لقطة من جلسة الحجامة (فيديو نموذجي)", service: "cupping", desc: "فيديو تجريبي للتصميم فقط.", consent: true, pub: true },
    { id: 6, type: "one", img: sample(30, "نموذج"), caption: "حالة جديدة", service: "massage", desc: "", consent: false, pub: false },
  ];
  const KEY = ck("er-gallery-v1");
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); return Array.isArray(v) && v.length ? v : null; } catch (e) { return null; } };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(G.items.filter((i) => !(i.video || "").startsWith("blob:")))); } catch (e) { /* quota */ } };
  const G = { items: load() || (CO_ID === "er" ? seed() : []), up: [], lb: null, filter: "all", uid: 100, comp: null };
  const mmss = (n) => X.num(Math.floor(n / 60)) + ":" + X.num(String(Math.floor(n % 60)).padStart(2, "0"));
  const pubs = () => G.items.filter((i) => i.pub);
  const ic = (n) => X.ic(n), esc = (s) => X.esc(s);
    const thumb = (i, cls = "") => i.type === "video"
    ? `<div class="gimg vid ${cls}"><img src="${i.poster || ""}" alt="${esc(i.caption)}" loading="lazy" decoding="async"><span class="play">${ic("play")}</span>${i.dur ? `<span class="dur">${mmss(i.dur)}</span>` : ""}</div>`
    : i.type === "ba"
    ? `<div class="gimg ba ${cls}"><div><img src="${i.before || ""}" alt="" loading="lazy" decoding="async"><span>قبل</span></div><div><img src="${i.after || ""}" alt="" loading="lazy" decoding="async"><span>بعد</span></div></div>`
    : `<div class="gimg ${cls}"><img src="${i.img || ""}" alt="${esc(i.caption)}" loading="lazy" decoding="async"></div>`;
  const svcName = (k) => X.CAT[k] || "أخرى";

  /* ───── الموقع العام ───── */
  function card(i) {
    return `<button class="gcard" data-gal="open" data-v="${i.id}" aria-label="افتح: ${esc(i.caption || "صورة")}">${thumb(i)}<span class="gcap"><b>${esc(i.caption || "بدون عنوان")}</b><small>${esc(svcName(i.service))}${i.type === "ba" ? " · قبل وبعد" : i.type === "video" ? " · فيديو" : ""}</small></span></button>`;
  }
  const carH = (cards, n, cls = "", style = "", trackCls = "ggrid", label = "المنشورات") => `<div class="car ${cls}"${style ? ` style="${style}"` : ""} data-car><div class="${trackCls} ${cls}" tabindex="0" role="region" aria-label="${label}، اسحب أو استخدم الأسهم" data-car-track>${cards}</div>${n > 1 ? `<div class="car-bar"><button class="car-btn" data-gal="car" data-v="prev" aria-label="السابق">${ic("chevron-right")}</button><span class="car-n muted" aria-live="polite" data-car-n>${X.num(1)} من ${X.num(n)}</span><button class="car-btn" data-gal="car" data-v="next" aria-label="التالي">${ic("chevron-left")}</button></div><button class="btn sm ghost car-all" data-gal="carall" aria-expanded="false"><span class="t-open">عرض الكل (${X.num(n)})</span><span class="t-close">رجوع للتصفح</span></button>` : ""}</div>`;
  const car = (list, cls = "", style = "") => carH(list.map(card).join(""), list.length, cls, style);
  const note = () => `<p class="gnote">${ic("shield-halved")}<span>الصور منشورة بموافقة أصحابها. النتائج بتختلف من شخص للتاني ومش ضمان لنتيجة معينة.</span></p>`;
  function teaser() {
    persist();
    const l = pubs().slice(0, 4); if (!l.length) return "";
    return `<section class="sect"><div class="sh"><div><h2>من أعمالنا</h2><p class="muted">لقطات حقيقية من جلساتنا</p></div><a class="btn sm ghost" href="#/gallery">كل الأعمال (${X.num(pubs().length)}) ${ic("chevron-left")}</a></div>${car(l, "tz")}</section>`;
  }
  function publicPage(r) {
    persist();
    const all = pubs(), st = r.params.get("state");
    const f = G.filter, list = f === "all" ? all : all.filter((i) => i.type === f);
    const cats = Object.keys(TYPES).filter((t) => all.some((i) => i.type === t));
    let body;
    if (st === "loading") body = `<div class="ggrid">${Array.from({ length: 6 }, () => `<div class="gcard sk"></div>`).join("")}</div>`;
    else if (!all.length || st === "empty") body = X.stateBox("", "images", "المعرض قيد التجهيز", "هنضيف قريباً صور من أعمالنا. تقدر تحجز جلستك وتشوف الخدمات في الأثناء.", `<a class="btn" href="#/services">شوف الخدمات</a>`);
    else body = `<div class="chips" role="group" aria-label="تصفية">${[["all", "الكل"], ...cats.map((c) => [c, c === "one" ? "صور" : c === "video" ? "فيديو" : "قبل وبعد"])].map(([k, l]) => `<button class="fbtn" data-gal="filter" data-v="${k}" aria-pressed="${f === k}">${l}</button>`).join("")}</div>${car(list, "", "margin-top:18px")}${note()}`;
    return `<div class="wrap"><div class="gh"><h1>معرض الأعمال</h1><p class="muted">حالات حقيقية من جلساتنا، بموافقة أصحابها.</p></div>${body}</div>`;
  }
  function lightbox(id) {
    const list = pubs(), idx = list.findIndex((x) => x.id === id), i = list[idx]; if (!i) return "";
    G.lb = id;
    const media = i.type === "video" ? `<div class="lbm"><figure class="vf"><video controls playsinline preload="metadata" poster="${i.poster || ""}" src="${i.video}"></video></figure></div>` : i.type === "ba" ? `<div class="lbm ba"><figure><img src="${i.before}" alt="قبل"><figcaption>قبل</figcaption></figure><figure><img src="${i.after}" alt="بعد"><figcaption>بعد</figcaption></figure></div>` : `<div class="lbm"><figure><img src="${i.img}" alt="${esc(i.caption)}"></figure></div>`;
    return `<div class="lb" role="dialog" aria-modal="true" aria-label="${esc(i.caption)}" data-gal="close"><div class="lbin" data-stop>
      <button class="lbx" data-gal="close" aria-label="إغلاق">${ic("xmark")}</button>${media}
      <div class="lbt"><div><h3>${esc(i.caption)}</h3><span class="tag mute">${esc(svcName(i.service))}</span>${i.desc ? `<p class="muted">${esc(i.desc)}</p>` : ""}</div>
      <div class="lbn"><button class="btn sm sec" data-gal="nav" data-v="${list[(idx - 1 + list.length) % list.length].id}" ${list.length < 2 ? "disabled" : ""} aria-label="السابق">${ic("chevron-right")}</button><span class="muted">${X.num(idx + 1)} / ${X.num(list.length)}</span><button class="btn sm sec" data-gal="nav" data-v="${list[(idx + 1) % list.length].id}" ${list.length < 2 ? "disabled" : ""} aria-label="التالي">${ic("chevron-left")}</button></div></div>${note()}</div></div>`;
  }

  /* ───── الأدمن ───── */
  const Q = () => G.up;
  const zone = (c) => {
    const e = c.err ? `<p class="errt zerr">${ic("circle-exclamation")} ${esc(c.err)}</p>` : "";
    const slot = (k, lab, src) => src ? `<div class="zs"><img src="${src}" alt=""><span class="tag mute">${lab}</span><button class="btn sm sec" data-gal="crm" data-v="${k}">${ic("xmark")}إزالة</button></div>` : `<label class="slot-up" for="gc-${k}">${ic("plus")}<span>${lab}</span><input id="gc-${k}" data-gal-cf-file="${k}" type="file" accept="image/jpeg,image/png,image/webp" hidden></label>`;
    if (c.up != null) return `<div class="urow up"><span class="ui">${ic("film")}</span><div class="ut"><b dir="ltr">${esc(c.name || "")}</b><div class="pbar" role="progressbar" aria-valuenow="${Math.round(c.up)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${c.up}%"></i></div><small class="muted">جاري الرفع ${X.num(Math.round(c.up))}٪</small></div></div>`;
    if (c.type === "one") return `<div class="zone">${slot("img", "اختار الصورة", c.img)}<p class="hint">JPG أو PNG أو WebP · لحد ${X.num(MAX_MB)} ميجا</p>${e}</div>`;
    if (c.type === "ba") return `<div class="zone"><div class="zba">${slot("before", "صورة قبل", c.before)}${slot("after", "صورة بعد", c.after)}</div><p class="hint">لازم الاتنين. نفس الزاوية والإضاءة أفضل. JPG أو PNG أو WebP · لحد ${X.num(MAX_MB)} ميجا للصورة</p>${e}</div>`;
    return c.video ? `<div class="zone"><div class="zs vz"><img src="${c.poster || ""}" alt=""><span class="play">${ic("play")}</span><span class="dur">${mmss(c.dur || 0)}</span></div><div class="row"><b dir="ltr" class="muted">${esc(c.name || "")}</b><button class="btn sm sec" data-gal="crm" data-v="video">${ic("xmark")}إزالة</button></div></div>`
      : `<div class="zone"><label class="drop" for="gc-video" tabindex="0"><span class="di">${ic("film")}</span><b>اختار فيديو أو اسحبه هنا</b><span class="muted">mp4 أو webm أو mov · لحد ${X.num(MAX_VMB)} ميجا · لحد ${X.num(MAX_VSEC / 60)} دقيقتين</span><input id="gc-video" data-gal-cf-file="video" type="file" accept="video/mp4,video/webm,video/quicktime" hidden></label>${e}</div>`;
  };
  function composer() {
    const c = G.comp; if (!c) return "";
    if (!c.type) return `<div class="card comp"><div class="row" style="justify-content:space-between"><h3>منشور جديد</h3><button class="btn sm ghost" data-gal="ccancel">${ic("xmark")}إلغاء</button></div><p class="muted">اختار نوع المنشور:</p><div class="tchoice">${Object.entries(TYPES).map(([k, [i, l, d]]) => `<button class="topt" data-gal="ctype" data-v="${k}"><span class="ti">${ic(i)}</span><b>${l}</b><small class="muted">${d}</small></button>`).join("")}</div></div>`;
    const ready = c.type === "one" ? c.img : c.type === "ba" ? c.before && c.after : c.video;
    const can = ready && c.consent;
    return `<div class="card comp"><div class="row" style="justify-content:space-between"><h3>منشور جديد: ${TYPES[c.type][1]}</h3><div class="row" style="gap:6px"><button class="btn sm ghost" data-gal="cback">${ic("arrow-right")}تغيير النوع</button><button class="btn sm ghost" data-gal="ccancel" aria-label="إلغاء">${ic("xmark")}</button></div></div>
      ${zone(c)}
      <div class="fld"><label for="cc-cap">العنوان</label><input id="cc-cap" class="inp" data-gal-cf="caption" value="${esc(c.caption)}" maxlength="80" placeholder="مثال: جلسة حجامة للظهر"></div>
      <div class="cgrid2"><div class="fld"><label for="cc-svc">نوع الخدمة <span class="opt-l">(اختياري)</span></label><select id="cc-svc" class="inp" data-gal-cf="service">${Object.entries(X.CAT).map(([k, l]) => `<option value="${k}" ${c.service === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="fld"><label for="cc-d">وصف قصير <span class="opt-l">(اختياري)</span></label><input id="cc-d" class="inp" data-gal-cf="desc" value="${esc(c.desc)}" maxlength="140"></div></div>
      <label class="consent ${c.consent ? "on" : ""}"><input type="checkbox" data-gal-cc ${c.consent ? "checked" : ""}><span>${ic("user-shield")}<b>الشخص في ${c.type === "video" ? "الفيديو" : "الصورة"} وافق كتابياً على النشر</b><small class="muted">لازم تحتفظ بالموافقة عندك. من غيرها مينفعش النشر.</small></span></label>
      <div class="gbar"><button class="btn ghost" data-gal="ccancel">إلغاء</button><div class="row" style="gap:8px"><button class="btn sec" data-gal="csave" data-v="draft" ${ready ? "" : 'aria-disabled="true"'}>${ic("floppy-disk")}حفظ كمسودة</button><button class="btn" data-gal="csave" data-v="pub" ${can ? "" : 'aria-disabled="true"'}>${ic("eye")}نشر</button></div></div>
      ${!ready ? `<p class="hint warn-t">${ic("circle-info")} ${c.type === "ba" ? "ارفع صورة «قبل» و«بعد» الأول." : c.type === "video" ? "ارفع الفيديو الأول." : "اختار الصورة الأول."}</p>` : !c.consent ? `<p class="hint warn-t">${ic("circle-info")} أكد الموافقة عشان تقدر تنشر. تقدر تحفظ كمسودة من غيرها.</p>` : ""}</div>`;
  }
  function adminView(r) {
    persist();
    const st = r.params.get("state");
    let items = G.items, up = Q();
    if (st === "empty") { items = []; up = []; }
    if (st === "failed") up = [{ id: "f1", name: "clip.avi", state: "err", msg: "نوع الملف غير مدعوم. استخدم mp4 أو webm أو mov." }, { id: "f2", name: "session-full.mp4", state: "err", msg: "حجم الفيديو ٣١٢ ميجا، الحد الأقصى ٥٠ ميجا." }, { id: "f3", name: "IMG_9981.jpg", state: "err", msg: "حجم الصورة ٨٫٢ ميجا، الحد الأقصى ٥ ميجا." }];
    if (st === "composer" && !G.comp) G.comp = { type: "video", caption: "", service: "cupping", desc: "", consent: false, up: 58, name: "session-clip.mp4" };
    if (st === "choose" && !G.comp) G.comp = { type: null };
    const np = items.filter((i) => i.pub).length;
    const upl = up.length ? `<div class="card upl"><h3>ملفات اترفضت</h3>${up.map((u) => `<div class="urow ${u.state}"><span class="ui">${ic("circle-exclamation")}</span><div class="ut"><b dir="ltr">${esc(u.name)}</b><small class="errt">${esc(u.msg)}</small></div><button class="btn sm sec" data-gal="uprm" data-v="${u.id}">${ic("xmark")}إخفاء</button></div>`).join("")}</div>` : "";
    let list;
    if (!items.length) list = X.stateBox("", "images", "لسه مفيش منشورات في المعرض", `أضف منشور: صورة، أو قبل وبعد، أو فيديو قصير من شغلك. أي صورة فيها وجه شخص أو علامة تعرّفه محتاجة موافقة كتابية. المنشور مش هيظهر في الموقع غير بعد ما تأكد الموافقة وتنشره.`, `<button class="btn" data-gal="cnew">${ic("plus")}إضافة أول منشور</button>`);
    else list = `<div class="gadm">${items.map((i, n) => item(i, n, items.length)).join("")}</div>`;
    return `<div class="stack">
      <div class="card ginfo"><div class="row" style="justify-content:space-between"><div><h3>معرض الأعمال</h3><p class="muted">${X.num(items.length)} منشور · ${X.num(np)} منشورة · ${X.num(items.length - np)} مسودة</p></div><div class="row"><button class="btn" data-gal="cnew">${ic("plus")}إضافة منشور</button><a class="btn ghost" href="#/gallery" target="_blank" rel="noopener">${ic("arrow-up-right-from-square")}شوفه في الموقع</a></div></div></div>
      <div class="notice warn consent-n">${ic("user-shield")}<span><b>موافقة الشخص قبل النشر.</b> مينفعش تنشر صورة أو فيديو لشخص من غير موافقته الصريحة. ظلل خانة الموافقة في كل منشور، وبعدها بس هيتفتح زر النشر.</span></div>
      ${composer()}${upl}${list}</div>`;
  }
  function item(i, n, total) {
    const slots = i.type === "ba" && (!i.before || !i.after);
    const media = i.type === "video" ? thumb(i)
      : i.type === "ba"
      ? `<div class="gimg ba">${["before", "after"].map((k) => i[k] ? `<div><img src="${i[k]}" alt="" loading="lazy"><span>${k === "before" ? "قبل" : "بعد"}</span></div>` : `<label class="slot-up" for="gs-${i.id}-${k}"><i class="fa-solid fa-plus"></i><span>صورة ${k === "before" ? "قبل" : "بعد"}</span><input id="gs-${i.id}-${k}" data-gal-slot="${i.id}:${k}" type="file" accept="image/jpeg,image/png,image/webp" hidden></label>`).join("")}</div>`
      : `<div class="gimg"><img src="${i.img}" alt="" loading="lazy"></div>`;
    const can = i.consent && !slots;
    return `<article class="card gi ${i.pub ? "pub" : ""}" data-id="${i.id}">
      <div class="gm">${media}<span class="tag ${i.pub ? "ok" : "mute"}">${i.pub ? "منشورة" : "مسودة"}</span>${i.type !== "one" ? `<span class="tag mute">${TYPES[i.type][1]}</span>` : ""}</div>
      <div class="gf"><h4 class="gt">${esc(i.caption || "بدون عنوان")}<small class="muted">${esc(svcName(i.service))}</small></h4><details class="gedit" ${!can ? "open" : ""}><summary>${ic("pen")} تعديل التفاصيل والموافقة</summary><div class="gedit-in"><div class="fld"><label for="c${i.id}">العنوان</label><input id="c${i.id}" class="inp" data-gal-f="${i.id}:caption" value="${esc(i.caption)}" maxlength="80" placeholder="مثال: جلسة حجامة للظهر"></div>
      <div class="fld"><label for="s${i.id}">نوع الخدمة <span class="opt-l">(اختياري)</span></label><select id="s${i.id}" class="inp" data-gal-f="${i.id}:service">${Object.entries(X.CAT).map(([k, l]) => `<option value="${k}" ${i.service === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="fld"><label for="d${i.id}">وصف قصير <span class="opt-l">(اختياري)</span></label><textarea id="d${i.id}" class="inp" rows="2" maxlength="140" data-gal-f="${i.id}:desc">${esc(i.desc)}</textarea></div>
      <label class="consent ${i.consent ? "on" : ""}"><input type="checkbox" data-gal-c="${i.id}" ${i.consent ? "checked" : ""}><span>${ic("user-shield")}<b>الشخص في ${i.type === "video" ? "الفيديو" : "الصورة"} وافق كتابياً على النشر</b><small class="muted">لازم تحتفظ بالموافقة عندك. من غيرها مينفعش النشر.</small></span></label>
      </div></details><div class="gbar"><div class="row" style="gap:8px"><button class="btn sm sec" data-gal="up" data-v="${i.id}" ${n === 0 ? "disabled" : ""} aria-label="لفوق">${ic("arrow-up")}</button><button class="btn sm sec" data-gal="down" data-v="${i.id}" ${n === total - 1 ? "disabled" : ""} aria-label="لتحت">${ic("arrow-down")}</button><span class="muted ord">ترتيب ${X.num(n + 1)}</span></div>
      <div class="row" style="gap:8px"><button class="btn sm ${i.pub ? "sec" : ""}" data-gal="pub" data-v="${i.id}" ${!i.pub && !can ? 'aria-disabled="true"' : ""}>${ic(i.pub ? "eye-slash" : "eye")}${i.pub ? "إلغاء النشر" : "نشر"}</button><button class="btn sm ghost danger-t" data-gal="del" data-v="${i.id}" aria-label="حذف">${ic("trash")}</button></div></div>
      ${!i.pub && !can ? `<p class="hint warn-t">${ic("circle-info")} ${slots ? "ارفع صورة «قبل» و«بعد» الأول." : "أكد موافقة المريض الأول عشان تقدر تنشر."}</p>` : ""}</div></article>`;
  }

  /* ───── رفع ───── */
  function byId(id) { return G.items.find((x) => x.id === +id); }
  function move(id, d) { const n = G.items.findIndex((x) => x.id === +id), m = n + d; if (m < 0 || m >= G.items.length) return; [G.items[n], G.items[m]] = [G.items[m], G.items[n]]; X.render(); }
  const readImg = (file, cb) => {
    const c = G.comp; c.err = null;
    if (!OK.test(file.type)) { c.err = "نوع الملف غير مدعوم. استخدم JPG أو PNG أو WebP."; return X.render(); }
    if (file.size > MAX_MB * 1048576) { c.err = `حجم الصورة ${(file.size / 1048576).toFixed(1)} ميجا، الحد الأقصى ${MAX_MB} ميجا.`.replace(/\d/g, (d) => X.num(d)); return X.render(); }
    const rd = new FileReader(); rd.onload = () => { cb(rd.result); X.render(); }; rd.readAsDataURL(file);
  };
  function readVideo(file) {
    const c = G.comp; c.err = null;
    if (!OKV.test(file.type)) { c.err = "نوع الملف غير مدعوم. استخدم mp4 أو webm أو mov."; return X.render(); }
    if (file.size > MAX_VMB * 1048576) { c.err = `حجم الفيديو ${(file.size / 1048576).toFixed(0)} ميجا، الحد الأقصى ${MAX_VMB} ميجا.`.replace(/\d/g, (d) => X.num(d)); return X.render(); }
    const url = URL.createObjectURL(file), v = document.createElement("video");
    v.preload = "metadata"; v.muted = true; v.playsInline = true; v.src = url;
    v.onerror = () => { c.err = "الفيديو ده مش بيتفتح. جرّب ملف تاني."; X.render(); };
    v.onloadedmetadata = () => {
      if (v.duration > MAX_VSEC) { c.err = `مدة الفيديو أطول من دقيقتين.`; return X.render(); }
      c.name = file.name; c.dur = v.duration; c.up = 4;
      const t = setInterval(() => { c.up = Math.min(100, c.up + 14 + Math.random() * 18); if (c.up >= 100) { clearInterval(t); c.up = null; c.video = url; v.currentTime = Math.min(1, v.duration / 2); } X.render(); }, 200);
    };
    v.onseeked = () => { try { const cv = document.createElement("canvas"); cv.width = v.videoWidth || 640; cv.height = v.videoHeight || 360; cv.getContext("2d").drawImage(v, 0, 0, cv.width, cv.height); c.poster = cv.toDataURL("image/jpeg", .82); } catch (e) { c.poster = ""; } X.render(); };
  }
  function act(a, v) {
    switch (a) {
      case "open": document.getElementById("lbhost").innerHTML = lightbox(+v); document.querySelector(".lbx")?.focus(); break;
      case "close": document.getElementById("lbhost").innerHTML = ""; G.lb = null; break;
      case "nav": document.getElementById("lbhost").innerHTML = lightbox(+v); break;
      case "filter": G.filter = v; X.render(); break;
      case "up": move(v, -1); break;
      case "down": move(v, 1); break;
      case "uprm": G.up = G.up.filter((u) => u.id !== v); X.render(); break;
      case "cnew": G.comp = { type: null, caption: "", service: "cupping", desc: "", consent: false }; X.render(); document.querySelector(".comp")?.scrollIntoView({ block: "center" }); break;
      case "ctype": Object.assign(G.comp, { type: v, err: null }); X.render(); break;
      case "cback": G.comp = { ...G.comp, type: null, err: null }; X.render(); break;
      case "ccancel": G.comp = null; X.render(); break;
      case "crm": { const c = G.comp; if (v === "video") { c.video = c.poster = null; c.dur = 0; } else c[v] = ""; X.render(); break; }
      case "csave": {
        const c = G.comp; const ready = c.type === "one" ? c.img : c.type === "ba" ? c.before && c.after : c.video;
        if (!ready) return X.toast("ناقص ملف", "err");
        if (v === "pub" && !c.consent) return X.toast("أكد الموافقة الأول", "err");
        G.items.unshift({ id: ++G.uid, type: c.type, img: c.img, before: c.before, after: c.after, video: c.video, poster: c.poster, dur: c.dur, caption: c.caption || "بدون عنوان", service: c.service, desc: c.desc, consent: c.consent, pub: v === "pub" });
        G.comp = null; X.render(); X.toast(v === "pub" ? "اتنشر المنشور في الموقع" : "اتحفظ كمسودة"); break; }
      case "pub": { const i = byId(v); if (i.pub) { i.pub = false; X.toast("اتشال من الموقع"); } else if (!i.consent) { X.toast("أكد الموافقة الأول", "err"); } else if (i.type === "ba" && !(i.before && i.after)) { X.toast("ناقص صورة قبل أو بعد", "err"); } else { i.pub = true; X.toast("اتنشر في الموقع"); } X.render(); break; }
      case "del": { const i = byId(v); X.sheet(`<h3>حذف المنشور؟</h3><p>${esc(i.caption || "منشور بدون عنوان")} هيتحذف نهائياً ويختفي من الموقع.</p><div class="row"><button class="btn danger" data-gal="delyes" data-v="${v}">${ic("trash")}احذف</button><button class="btn ghost" data-a="closesheet">إلغاء</button></div>`); break; }
      case "delyes": G.items = G.items.filter((x) => x.id !== +v); X.closeSheet(); X.render(); X.toast("اتحذف المنشور"); break;
    }
  }
  function init(ctx) {
    X = ctx;
    document.addEventListener("click", (e) => { const el = e.target.closest("[data-gal]"); if (!el) return; if (el.dataset.gal === "close" && e.target.closest("[data-stop]") && !e.target.closest(".lbx")) return; if (el.getAttribute("aria-disabled") === "true") { X.toast(el.dataset.gal === "csave" ? (G.comp && (G.comp.type === "ba" ? !(G.comp.before && G.comp.after) : !(G.comp.img || G.comp.video)) ? "ناقص ملف" : "أكد الموافقة الأول") : "أكد الموافقة الأول", "err"); return; } act(el.dataset.gal, el.dataset.v); });
    document.addEventListener("click", (e) => { const b = e.target.closest('[data-gal="carall"]'); if (!b) return; const c = b.closest("[data-car]"), on = c.classList.toggle("all"); b.setAttribute("aria-expanded", on); if (!on) c.scrollIntoView({ block: "nearest" }); });
    const carOf = (el) => el.closest("[data-car]");
    document.addEventListener("click", (e) => { const b = e.target.closest('[data-gal="car"]'); if (!b) return; const t = carOf(b).querySelector("[data-car-track]"), rtl = getComputedStyle(t).direction === "rtl", step = (t.firstElementChild ? t.firstElementChild.getBoundingClientRect().width + 12 : t.clientWidth) * (b.dataset.v === "next" ? 1 : -1) * (rtl ? -1 : 1); t.scrollBy({ left: step, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
    document.addEventListener("scroll", (e) => { const t = e.target; if (!t.matches?.("[data-car-track]")) return; const k = t.children, c = t.getBoundingClientRect(); let best = 0, d = 1e9; const mid = c.left + c.width / 2; for (let i = 0; i < k.length; i++) { const r = k[i].getBoundingClientRect(), x = Math.abs(r.left + r.width / 2 - mid); if (x < d) { d = x; best = i; } } const n = carOf(t).querySelector("[data-car-n]"); if (n) n.textContent = X.num(best + 1) + " من " + X.num(k.length); }, true);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && G.lb) act("close"); });
    document.addEventListener("change", (e) => {
      const cf = e.target.closest("[data-gal-cf-file]"); if (cf && cf.files[0]) { const k = cf.dataset.galCfFile, f = cf.files[0]; if (k === "video") readVideo(f); else readImg(f, (d) => { G.comp[k] = d; }); return; }
      const cc = e.target.closest("[data-gal-cc]"); if (cc) { G.comp.consent = cc.checked; X.render(); return; }
      const sel = e.target.closest("select[data-gal-cf]"); if (sel) { G.comp[sel.dataset.galCf] = sel.value; return; }
      const c = e.target.closest("[data-gal-c]"); if (c) { const i = byId(c.dataset.galC); i.consent = c.checked; if (!c.checked && i.pub) { i.pub = false; X.toast("اتشال من الموقع لأن الموافقة اتلغت", "err"); } X.render(); return; }
      const s2 = e.target.closest("[data-gal-slot]"); if (s2 && s2.files[0]) { const [id, k] = s2.dataset.galSlot.split(":"), file = s2.files[0];
        if (!OK.test(file.type) || file.size > MAX_MB * 1048576) { X.toast("الصورة لازم تكون JPG/PNG/WebP وأقل من ٥ ميجا", "err"); return; }
        const rd = new FileReader(); rd.onload = () => { byId(id)[k] = rd.result; X.render(); }; rd.readAsDataURL(file); return; }
      const t = e.target.closest("select[data-gal-f]"); if (t) { const [id, k] = t.dataset.galF.split(":"); byId(id)[k] = t.value; }
    });
    document.addEventListener("input", (e) => { const cf = e.target.closest("[data-gal-cf]"); if (cf && cf.tagName !== "SELECT") { G.comp[cf.dataset.galCf] = cf.value; return; } const t = e.target.closest("[data-gal-f]"); if (t && t.tagName !== "SELECT") { const [id, k] = t.dataset.galF.split(":"); byId(id)[k] = t.value; } });
    document.addEventListener("dragover", (e) => { if (e.target.closest?.(".drop")) { e.preventDefault(); e.target.closest(".drop").classList.add("over"); } });
    document.addEventListener("dragleave", (e) => e.target.closest?.(".drop")?.classList.remove("over"));
    document.addEventListener("drop", (e) => { const d = e.target.closest?.(".drop"); if (d && G.comp?.type === "video") { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) readVideo(f); } });
  }
  return { init, carH, teaser, publicPage, adminView, _G: G };
})();
