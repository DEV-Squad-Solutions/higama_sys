/* بيانات حقيقية من الموقع الفعلي higamaplatform.com (GET /v2/api/sessions) بتاريخ الاستخراج.
   الإيموجي اتشالت من العرض فقط (rawName بيحتفظ بالاسم الأصلي). */
const SERVICES = [
 {
  "id": 22,
  "name": "الحجامه علي الجسم كامل",
  "rawName": "الحجامه علي الجسم كامل 🩸",
  "cat": "cupping",
  "dur": 40,
  "price": 380,
  "desc": "انواعها :\n. حجامة علاجية\n. حجامة رياضية\n. حجامة وقائية\nجلسات تهدف إلى تنشيط الدورة الدموية، تخفيف الآلام العضلية والمفصلية، تحسين الحركة، ودعم الجسم في التخلص من الإجهاد والتوتر تحت إشراف متخصص.",
  "img": "assets/services/22.png"
 },
 {
  "id": 23,
  "name": "المساج 60د",
  "rawName": "المساج 60د💆‍♀️",
  "cat": "massage",
  "dur": 60,
  "price": 510,
  "desc": "متاح جلسات\nمساج علاجي\nمساج استرخائي\nمساج رياضي\n تقنيات تدليك احترافية تساعد على فك الشد العضلي، تقليل التوتر والإجهاد، تحسين الدورة الدموية، واستعادة الشعور بالراحة والنشاط.",
  "img": "assets/services/23.jpg"
 },
 {
  "id": 24,
  "name": "الريكافري علي الجسم كامل",
  "rawName": "الريكافري علي الجسم كامل ❄️",
  "cat": "recovery",
  "dur": 120,
  "price": 850,
  "desc": "جلسه مساج لمده 60د\nحجامه علي الجسم كامل \nفوطه ناريه \nمساج بالاحجار الساخنه علي الجسم كامل \nجلسات تستخدم \n.للاستشفاء العضلي خاصه للرياضيين \n.فك الشد العضلي\n.تحسين الدورة الدموية\nوهي جلسات مخصصة للرياضيين والأشخاص النشطين تساعد على تسريع التعافي بعد التمارين أو المجهود البدني، وتقليل الإجهاد العضلي وتحسين الأداء البدني.",
  "img": "assets/services/24.jpg"
 },
 {
  "id": 26,
  "name": "الجلسات المنزلية",
  "rawName": "🏠 الجلسات المنزلية",
  "cat": "other",
  "dur": 90,
  "price": 1500,
  "desc": "نقدم خدمات علاجية وتأهيلية في منزلك بكل راحة وخصوصية، وتشمل: الحجامة العلاجية، المساج العلاجي والاسترخائي، جلسات الريكافري، تأهيل الإصابات، وتمارين تحسين القوام والحركة، باستخدام أدوات معقمة وبرامج مخصصة لكل حالة، لتوفير رعاية احترافية دون الحاجة إلى الانتقال إلى المركز.",
  "img": "assets/services/26.png"
 },
 {
  "id": 27,
  "name": "حجامه علي الظهر والكتف",
  "rawName": "حجامه علي الظهر والكتف 🩸",
  "cat": "cupping",
  "dur": 30,
  "price": 300,
  "desc": "جلسة حجامة الظهر والكتف: تهدف إلى تخفيف الشعور بالشد العضلي والإجهاد، والمساعدة على الاسترخاء وتحسين الإحساس بالراحة في منطقة الظهر والكتفين.",
  "img": "assets/services/27.png"
 },
 {
  "id": 28,
  "name": "مساج 30د",
  "rawName": "مساج 30د💆🏻",
  "cat": "massage",
  "dur": 30,
  "price": 255,
  "desc": "جلسة مساج لمدة 30 دقيقة علي الظهر والكتف والذراع، تركز على تخفيف الشد العضلي والإجهاد، واسترخاء العضلات وتحسين الشعور بالراحة",
  "img": "assets/services/28.jpg"
 },
 {
  "id": 29,
  "name": "ريكافري علي الظهر والكتف",
  "rawName": "ريكافري علي الظهر والكتف 🦾",
  "cat": "recovery",
  "dur": 60,
  "price": 595,
  "desc": "مساج 30د\nحجامه علي الظهر والكتف \nفوطه ناريه علي الظهر \nمساج بالأحجار الساخنة علي الظهر والكتف \nجلسات تستخدم \n.للاستشفاء العضلي خاصه للرياضيين \n.فك الشد العضلي\n.تحسين الدورة الدموية\nوهي جلسات مخصصة للرياضيين والأشخاص النشطين تساعد على تسريع التعافي بعد التمارين أو المجهود البدني، وتقليل الإجهاد العضلي وتحسين الأداء البدني.",
  "img": "assets/services/29.jpg"
 },
 {
  "id": 30,
  "name": "مساج45د",
  "rawName": "مساج45د💆🏻",
  "cat": "massage",
  "dur": 45,
  "price": 375,
  "desc": "جلسة مساج لمدة 45 دقيقة،علي القدمين والظهر والكتف والذراع تستهدف تخفيف التوتر والشد العضلي، وتحسين استرخاء العضلات ومنح الجسم إحساسًا بالراحة والانتعاش.",
  "img": "assets/services/30.jpg"
 },
 {
  "id": 31,
  "name": "باكدج العريس",
  "rawName": "باكدج العريس",
  "cat": "other",
  "dur": 150,
  "price": 1800,
  "desc": "استعد ليوم فرحك بإطلالة وانتعاش يليقوا بيك!\nCupping Therapy: جلسة حجامة قبل الفرح بـ 7 إلى 10 أيام.\nMoroccan & Turkish Bath: حمام مغربي وتركي قبل الفرح بيوم لتنظيف البشرة والعناية بالجسم.\nRelaxing Massage: جلسة مساج استرخائي لمدة ساعة لتخفيف التوتر والاستمتاع بالاسترخاء.\nElsharawy Recovery Your Special Day Starts with Self-Care.",
  "img": "assets/services/31.jpg"
 },
 {
  "id": 32,
  "name": "مساج90د vip",
  "rawName": "مساج90د vip🫅🏻",
  "cat": "massage",
  "dur": 90,
  "price": 765,
  "desc": "جلسة مساج لمدة 90 دقيقة،\n60د مساج ميديكال و30 د مساج بالاحجار الساخنه  تجربة متكاملة تساعد على استرخاء العضلات، تخفيف الشد والتوتر، وتحسين الإحساس بالراحة والنشاط من خلال تدليك احترافي للجسم بالكامل.",
  "img": "assets/services/32.jpg"
 }
];
const CAT = { cupping: "الحجامة", massage: "المساج", recovery: "الريكافري", other: "جلسات خاصة" };
const COMPLAINTS = {
  rehab: ["إصابات العمود الفقري","إصابات الكتف","إصابات المرفق والرسغ","إصابات الحوض والفخذ","إصابات الركبة","إصابات الساق والكاحل والقدم"],
  general: ["آلام الظهر","آلام الرقبة","الصداع والشقيقة","الإرهاق وضعف المناعة","ضعف الدورة الدموية","مشاكل النوم","التوتر والقلق","مشاكل الهضم"],
};
const CONDITIONS = ["ضغط دم","سكر","أمراض قلب","أنيميا","لا يوجد"];
/* من صفحة "من نحن" الحقيقية */
const ABOUT_STATIC = {
  intro: "مركز متخصص في الحجامة العلاجية، المساج العلاجي والاسترخائي، الريكافري الرياضي، والتأهيل الحركي.",
  about: "نحن مركز متخصص في تقديم خدمات علاجية متكاملة تعتمد على الدمج بين الأساليب العلمية الحديثة والخبرة العملية في التعامل مع مختلف الحالات، بدايةً من آلام العضلات والمفاصل وحتى إصابات الملاعب وبرامج التأهيل والاستشفاء الرياضي.",
  mission: "تقديم خدمات علاجية احترافية تساعد على تحسين الصحة، تخفيف الألم، واستعادة النشاط والحيوية من خلال تقييم دقيق وخطط علاجية مخصصة لكل حالة، بدون مبالغة أو وعود غير واقعية.",
  values: ["الشفافية والوضوح بدون تجميل", "النظافة والمعايير المهنية العالية", "احترام احتياجات كل عميل", "الدمج بين التراث والعلم الحديث"],
};
/* بيانات المركز (من الفوتر الحقيقي). المطلوب يبقى قابل للتعديل من لوحة الأدمن. */
const CLINIC_DEFAULT = {
  nameEn: "ELSHARAWY RECOVERY",
  nameAr: "",
  tagline: "مركز الحجامة والاستشفاء المتكامل",
  taglineEn: "Integrated cupping and recovery center",
  logo: "assets/logo-er.webp",
  about: ABOUT_STATIC.about,
  aboutEn: "A specialist center offering integrated therapeutic services that combine modern methods with hands-on experience, from muscle and joint pain to sports injuries and athletic recovery programs.",
  footerTag: "حجامة تريّحك، وتعافٍ يرجّعك لحركتك",
  footerTagEn: "Cupping that relaxes you, recovery that gets you moving",
  footerAboutEn: "Cupping, therapeutic massage and recovery sessions in one place, with a professional team and high standards. A session that fits your need, booked in a minute.",
  footerAbout: "جمعنا الحجامة والمساج العلاجي وجلسات الاستشفاء في مكان واحد، بفريق محترف ونظافة ومعايير مهنية. جلسة على قدّ احتياجك، وحجز في دقيقة.",
  phone: "01031830595",
  whatsapp: "01031830595",
  social: [
    { k: "facebook", url: "https://www.facebook.com/share/1EDRsWSDnp/" },
    { k: "tiktok", url: "https://www.tiktok.com/@pro.recovery1" },
  ],
  hours: null, /* مش موجودة في الموقع الحالي: الأدمن يحددها */
  branches: [
    { id: 1, name: "الفرع الرئيسي", address: "", lat: 30.358355, lng: 31.1994639, mapsUrl: "https://maps.app.goo.gl/AkL9yxzJNQ4DTodT6", primary: true },
  ],
};

/* ───── تعدد الشركات (نموذج): كل شركة ليها ملف هوية ولون ───── */
const NILE_CLINIC = {
  nameEn: "NILE PHYSIO",
  nameAr: "نموذج: مركز النيل",
  tagline: "نموذج: مركز علاج طبيعي وتأهيل حركي",
  logo: "", /* فاضي = شعار حرفي تلقائي بلون الشركة */
  taglineEn: "Sample: physiotherapy and rehab center",
  aboutEn: "Sample: a center for physiotherapy, movement rehab and sports injuries, with a certified team and a plan for each case.",
  footerTagEn: "Sample: rehab that brings you back stronger",
  footerAboutEn: "Sample: physiotherapy and rehab sessions to professional standards, booked in a minute.",
  about: "نموذج: مركز متخصص في العلاج الطبيعي والتأهيل الحركي وإصابات الملاعب، بفريق معتمد وخطة علاج مخصصة لكل حالة.",
  footerTag: "نموذج: تأهيل يرجّعك أقوى",
  footerAbout: "نموذج: جلسات علاج طبيعي وتأهيل بمعايير مهنية، وحجز في دقيقة.",
  phone: "",
  whatsapp: "",
  social: [],
  hours: null,
  branches: [
    { id: 1, name: "الفرع الرئيسي", address: "", lat: 30.0444, lng: 31.2357, mapsUrl: "", primary: true },
  ],
};
const COMPANIES_DEFAULT = [
  { id: "er", sample: false, color: "#0B7A83", clinic: CLINIC_DEFAULT },
  { id: "nile", sample: true, color: "#4B45B0", clinic: NILE_CLINIC },
];

/* ───── المستأجرين (الشركات) والأدوار واللغة ───── */
const LS = {
  get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* quota */ } },
};
const COMPANIES = (() => { const v = LS.get("er-companies-v1", null); return Array.isArray(v) && v.length ? v : COMPANIES_DEFAULT.map((c) => ({ id: c.id, nameEn: c.clinic.nameEn, color: c.color, logo: c.clinic.logo, sample: c.sample })); })();
const saveCompanies = () => LS.set("er-companies-v1", COMPANIES);
const USERS_DEFAULT = [
  { id: "u1", name: "أحمد طاهر", email: "ahmed@example.com", role: "super", co: "*", sample: true },
  { id: "u2", name: "مدير الشراوي", email: "admin.er@example.com", role: "admin", co: "er", sample: true },
  { id: "u3", name: "مدير النيل", email: "admin.nile@example.com", role: "admin", co: "nile", sample: true },
  { id: "u6", name: "موظف الشراوي", email: "staff.er@example.com", role: "staff", co: "er", perms: ["services", "gallery"], sample: true },
  { id: "u4", name: "عميل الشراوي", email: "client.er@example.com", role: "user", co: "er", sample: true },
  { id: "u5", name: "عميل النيل", email: "client.nile@example.com", role: "user", co: "nile", sample: true },
];
const USERS = (() => { const v = LS.get("er-users-v1", null); return Array.isArray(v) && v.length ? v : USERS_DEFAULT.map((u) => ({ ...u })); })();
const saveUsers = () => LS.set("er-users-v1", USERS);
/* Sign-in state (prototype simulation, kept in this browser only). The first super admin is created on the first-run setup screen (js/auth.js). */
const AUTH_STATE = (() => { const v = LS.get("er-auth-v1", null); return v && typeof v === "object" ? { setup: !!v.setup, creds: v.creds || {}, session: v.session || null } : { setup: false, creds: {}, session: null }; })();
const saveAuth = () => LS.set("er-auth-v1", AUTH_STATE);
/* Each center has its own readable link: index.html?c=<center-name>. The link decides which center a visitor (and a new customer) belongs to. Old ?c=<id> links keep working. */
const slugify = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const coSlug = (c) => { const base = slugify(c.nameEn) || c.id; const first = COMPANIES.find((x) => (slugify(x.nameEn) || x.id) === base); return first && first.id !== c.id ? base + "-" + c.id : base; };
const coBySlug = (q) => COMPANIES.find((c) => c.id === q || coSlug(c) === String(q || "").toLowerCase());
const SITE_CO = (() => { const q = coBySlug(new URLSearchParams(location.search).get("c")); if (q) localStorage.setItem("er-site-co", q.id); const w = localStorage.getItem("er-site-co"); return COMPANIES.some((c) => c.id === w) ? w : COMPANIES[0].id; })();
const centerLink = (id) => location.href.split(/[?#]/)[0] + "?c=" + coSlug(COMPANIES.find((c) => c.id === id) || { id, nameEn: id });
const SESSION = (() => { const u = AUTH_STATE.session ? USERS.find((x) => x.id === AUTH_STATE.session) || null : null; return u && u.role !== "super" && u.co !== SITE_CO ? null : u; /* only the super admin crosses centers; admins and customers stay on their own center link */ })();
const GUEST = !SESSION;
/* "view as" is a super-admin-only demo tool */
const VIEW_AS = SESSION && SESSION.role === "super" ? USERS.find((u) => u.id === localStorage.getItem("er-persona")) || null : null;
const PERSONA = VIEW_AS || SESSION || { id: "guest", name: "زائر", email: "", role: "user", co: SITE_CO };
const ROLE = PERSONA.role;
const PERMS = [["settings", "building", "بيانات المركز والمواعيد والموقع"], ["services", "hand-holding-heart", "الخدمات"], ["works", "briefcase", "سابقة الأعمال"], ["gallery", "images", "معرض الأعمال"], ["users", "users", "إدارة المستخدمين"]];
const TAB_PERM = { info: "settings", contact: "settings", hours: "settings", location: "settings", services: "services", works: "works", gallery: "gallery", users: "users" };
const canPerm = (k) => ROLE === "super" || ROLE === "admin" || (ROLE === "staff" && Array.isArray(PERSONA.perms) && PERSONA.perms.includes(k));
const canTab = (t) => canPerm(TAB_PERM[t]);
const CO_ID = (() => { const w = ROLE === "super" ? localStorage.getItem("er-co") : PERSONA.co; return COMPANIES.some((c) => c.id === w) ? w : COMPANIES[0].id; })();
const CO = COMPANIES.find((c) => c.id === CO_ID);
const ck = (k) => (CO_ID === "er" ? k : k + ":" + CO_ID);
const LANG = localStorage.getItem("er-lang") === "en" ? "en" : "ar";
function companyClinic(id) {
  if (id === "er") return CLINIC_DEFAULT;
  if (id === "nile") return NILE_CLINIC;
  const c = COMPANIES.find((x) => x.id === id) || { nameEn: "NEW CENTER", logo: "" };
  return { ...NILE_CLINIC, nameEn: c.nameEn, nameAr: "", logo: c.logo || "", tagline: "نموذج: مركز جديد", about: "نموذج: عرّف بمركزك هنا من إعدادات المركز.", footerTag: "", footerAbout: "نموذج: وصف مختصر للمركز.", social: [], branches: [{ id: 1, name: "الفرع الرئيسي", address: "", lat: 30.0444, lng: 31.2357, mapsUrl: "", primary: true }] };
}
const CAT_EN = { cupping: "Cupping", massage: "Massage", recovery: "Recovery", other: "Special sessions", physio: "Physiotherapy", rehab: "Rehab", general: "Services" };
if (CO_ID !== "er") { Object.keys(CAT).forEach((k) => delete CAT[k]); if (CO_ID === "nile") Object.assign(CAT, { physio: "علاج طبيعي", rehab: "تأهيل حركي", other: "جلسات خاصة" }); else CAT.general = "الخدمات"; }
const cn = (k) => (LANG === "en" ? CAT_EN[k] || CAT[k] : CAT[k]);
const NILE_SERVICES = [
  { id: 101, name: "جلسة علاج طبيعي", nameEn: "Physiotherapy session", cat: "physio", dur: 45, price: 400, desc: "نموذج: تقييم وجلسة علاج طبيعي لآلام العضلات والمفاصل.", descEn: "Sample: assessment and a physiotherapy session for muscle and joint pain.", icon: "person-walking", img: "" },
  { id: 102, name: "تأهيل إصابات الملاعب", nameEn: "Sports injury rehab", cat: "rehab", dur: 60, price: 550, desc: "نموذج: برنامج تأهيل بعد إصابات الملاعب بخطة مخصصة.", descEn: "Sample: a tailored rehab program after sports injuries.", icon: "person-running", img: "" },
  { id: 103, name: "تمارين تحسين القوام", nameEn: "Posture training", cat: "rehab", dur: 40, price: 300, desc: "نموذج: تمارين موجهة لتحسين القوام والحركة.", descEn: "Sample: guided exercises to improve posture and movement.", icon: "dumbbell", img: "" },
  { id: 104, name: "جلسة منزلية", nameEn: "Home visit", cat: "other", dur: 60, price: 800, desc: "نموذج: جلسة علاج طبيعي في المنزل.", descEn: "Sample: a physiotherapy session at your home.", icon: "house-medical", img: "" },
];
const ER_EN = { 22: ["Full-body cupping", "Therapeutic, sports or preventive cupping to boost circulation and ease muscle and joint tension, under specialist supervision."], 23: ["Massage, 60 min", "Therapeutic, relaxing or sports massage to release muscle tension and restore comfort."], 24: ["Full-body recovery", "60-min massage, full-body cupping, heat towel and hot-stone massage for muscle recovery."], 26: ["Home sessions", "Cupping, massage, recovery and rehab sessions at your home with sterilized tools."], 27: ["Back & shoulder cupping", "A cupping session for the back and shoulders to ease tension and promote relaxation."], 28: ["Massage, 30 min", "30-min massage for the back, shoulders and arms."], 29: ["Back & shoulder recovery", "Massage, cupping, heat towel and hot stones for the back and shoulders."], 30: ["Massage, 45 min", "45-min massage for the feet, back, shoulders and arms."], 31: ["Groom package", "Cupping, Moroccan and Turkish bath, and a relaxing massage before the big day."], 32: ["VIP massage, 90 min", "60 min medical massage plus 30 min hot-stone massage for the full body."] };
const enrichEn = () => SERVICES.forEach((s) => { const e = CO_ID === "er" && ER_EN[s.id]; if (e && !s.nameEn) { s.nameEn = e[0]; s.descEn = e[1]; } });
const sn = (s) => (LANG === "en" && s.nameEn ? s.nameEn : s.name);
const sd = (s) => (LANG === "en" && s.descEn ? s.descEn : s.desc);
/* ألوان الشركة: بنشتق باقي ألوان الهوية من لون واحد، ونمنع اللون اللي النص الأبيض عليه مش مقروء */
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixHex = (h, o, t) => "#" + hexRgb(h).map((v, i) => Math.round(v + (hexRgb(o)[i] - v) * t).toString(16).padStart(2, "0")).join("");
const lum = (h) => { const [r, g, b] = hexRgb(h).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const whiteContrast = (h) => 1.05 / (lum(h) + .05);
/* ───── Themes: one identity (type, shape, spacing, motion, slate headings); only the accent color changes. ───── */
const THEMES = [
  { id: "teal", ar: "تيل (الشراوي)", en: "Teal", hex: "#0B7A83" },
  { id: "indigo", ar: "نيلي", en: "Indigo", hex: "#4B45B0" },
  { id: "emerald", ar: "زمردي", en: "Emerald", hex: "#1B7A4B" },
  { id: "ocean", ar: "أزرق محيط", en: "Ocean", hex: "#2F5D8C" },
  { id: "plum", ar: "برقوقي", en: "Plum", hex: "#7A3E8E" },
  { id: "rose", ar: "وردي", en: "Rose", hex: "#B5365F" },
  { id: "burgundy", ar: "عنابي", en: "Burgundy", hex: "#9B2C4A" },
  { id: "copper", ar: "نحاسي", en: "Copper", hex: "#B04A1E" },
  { id: "gold", ar: "ذهبي", en: "Gold", hex: "#8A5A00" },
  { id: "charcoal", ar: "فحمي", en: "Charcoal", hex: "#2A343F" },
];
const themeOf = (hex) => THEMES.find((t) => t.hex.toUpperCase() === String(hex || "").toUpperCase()) || null;
const ADMIN_THEME = (() => { const id = localStorage.getItem("er-admin-theme"); return THEMES.find((t) => t.id === id) || THEMES[0]; })();
const ADM_LAYOUT = localStorage.getItem("er-admin-layout") === "top" ? "top" : "side";
const BRAND_VARS = ["--primary", "--focus", "--cta", "--cta-hover", "--accent-hover", "--green", "--lime", "--accent-soft"];
function applyBrand(h) {
  const r = document.documentElement.style;
  BRAND_VARS.forEach((k) => r.removeProperty(k));
  if (!/^#[0-9a-fA-F]{6}$/.test(h || "") || h.toUpperCase() === "#0B7A83") return;
  r.setProperty("--primary", h); r.setProperty("--focus", h); r.setProperty("--cta", mixHex(h, "#000000", .06)); r.setProperty("--cta-hover", mixHex(h, "#000000", .25));
  r.setProperty("--accent-hover", mixHex(h, "#FFFFFF", .15)); r.setProperty("--green", mixHex(h, "#FFFFFF", .18)); r.setProperty("--lime", mixHex(h, "#FFFFFF", .45)); r.setProperty("--accent-soft", mixHex(h, "#FFFFFF", .88));
}
applyBrand(CO.color);
document.documentElement.lang = LANG; document.documentElement.dir = LANG === "en" ? "ltr" : "rtl";

const ckFor = (id, k) => (id === "er" ? k : k + ":" + id);
