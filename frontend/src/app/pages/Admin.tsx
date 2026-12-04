import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { api, errorText, type Center, type Service } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useCenter } from "../lib/center";
import { I, moneyL, clean, numL, ymLabel, arCount, dateL, fmtDateL, fmtTimeL, BottomSheet, CAT, FilePick } from "../lib/ui";
import { AccountMenu, Logo } from "../layout/Shell";
import { own, HOME_WHY, HOME_STEPS, HOME_FAQ } from "./Public";
import { useConfirm, useConfirmSave } from "../lib/confirm";
import { PushToggle } from "../lib/push";

const TABS: [string, string, string, string | null][] = [
  ["bookings", "الحجوزات", "clipboard-list", "bookings"], ["services", "الخدمات", "list", "services"], ["schedule", "المواعيد", "clock", "admin"],
  ["center", "بيانات المركز", "building", "settings"], ["works", "سابقة الأعمال", "briefcase", "works"], ["gallery", "المعرض", "images", "gallery"], ["testimonials", "آراء العملاء", "comments", "works"], ["h-hero", "أول الصفحة (العنوان الرئيسي)", "star", "settings"], ["h-stats", "الأرقام السريعة", "chart-simple", "settings"], ["h-why", "ليه تختارنا؟", "thumbs-up", "settings"], ["h-how", "احجز في ٣ خطوات", "shoe-prints", "settings"], ["h-faq", "أسئلة شائعة", "circle-question", "settings"], ["h-cta", "الدعوة للحجز (آخر الصفحة)", "bullhorn", "settings"],
  ["specialists", "المتخصصين", "user-doctor", "admin"], ["payments", "الدفع", "credit-card", "admin"], ["staff", "الفريق", "user-shield", "admin"], ["consults", "الاستشارات", "comments", "admin"],
];
const can = (u: { role: string; perms: string[] | null }, k: string | null) => !k || (k === "bookings" ? u.role === "admin" || u.role === "specialist" : k === "admin" ? u.role === "admin" : u.role === "admin" || !!u.perms?.includes(k));

function useLoad<T>(path: string) {
  const [d, setD] = useState<T | null>(null); const [err, setErr] = useState("");
  const load = useCallback(() => { api.get<T>(path).then((r) => setD(r.data)).catch((e) => setErr(errorText(e))); }, [path]);
  useEffect(load, [load]);
  return { d, err, load };
}
export const Msg = ({ ok, err }: { ok?: string; err?: string }) => err ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{err}</span></div> : ok ? <div className="notice ok"><I n="circle-check" /><span>{ok}</span></div> : null;
export const Fld = ({ id, label, v, set, ...x }: { id: string; label: string; v: string; set: (s: string) => void } & Record<string, unknown>) =>
  <div className="fld"><label htmlFor={id}>{label}</label><input id={id} className="inp" value={v} onChange={(e) => set(e.target.value)} {...x} /></div>;

/** Downscale and re-encode photos to JPEG before uploading: iPhone shots arrive huge (and sometimes HEIC), and the public site shows them as JPEG anyway. Falls back to the original file when the browser can't decode it. */
async function prepareImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 2048 / Math.max(img.width, img.height));
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(img.width * scale));
    cv.height = Math.max(1, Math.round(img.height * scale));
    cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
    img.close();
    const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/jpeg", 0.85));
    if (blob && blob.size < file.size) return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { /* undecodable here: send it as is */ }
  return file;
}

async function upload(file: File): Promise<string> {
  const fd = new FormData(); fd.append("file", await prepareImage(file));
  return (await api.post<{ path: string }>("/admin/upload", fd)).data.path;
}

interface BK { proof_uploaded_at?: string | null; created_at?: string; id: number; booking_ref: string; status: string; awaiting_email?: boolean; appointment_date: string; appointment_start: string; guest_name: string | null; guest_phone: string | null; gender?: string | null; notes?: string | null; conditions?: string[] | string | null; goals?: string[] | string | null; blood_thinner?: boolean | number | null; specialist?: { name: string } | null; payment_status?: string; payment_channel?: string | null; payment_amount?: string | null; is_deposit?: boolean | number | null; paid_at?: string | null; refund_status?: string; refund_amount?: string | null; user: { name: string; phone: string | null; email?: string | null; age?: number | null; weight?: number | null } | null; therapy_session: { name_ar: string; price?: number | string; duration_minutes?: number } | null }

const PAYCH: Record<string, string> = { card: "كارت", wallet: "محفظة موبايل (فودافون كاش)", instapay: "إنستا باي" };
const list = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === "string" && v ? (() => { try { const p = JSON.parse(v); return Array.isArray(p) ? p : [v]; } catch { return [v]; } })() : []).map(String);

/** Everything about one booking: who, when, and whether it has been paid. */
/** The Vodafone Cash screenshot: fetched with the admin's session (the file has no public URL) and shown as an image. */
function ProofImage({ id, at }: { id: number; at: string }) {
  const [src, setSrc] = useState(""); const [bad, setBad] = useState(false);
  useEffect(() => {
    let url = ""; let live = true;
    api.get(`/admin/bookings/${id}/proof`, { responseType: "blob" }).then((r) => { if (live) { url = URL.createObjectURL(r.data); setSrc(url); } }).catch(() => live && setBad(true));
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [id, at]);
  if (bad) return <p className="notice err" role="alert">تعذر تحميل صورة التحويل.</p>;
  return src ? <a href={src} target="_blank" rel="noopener"><img src={src} alt="صورة تحويل فودافون كاش" data-testid="proof-img" style={{ width: "100%", maxHeight: 420, objectFit: "contain", borderRadius: 12, background: "var(--surface-2, #0001)" }} /></a> : <p className="muted">جارٍ تحميل الصورة...</p>;
}

/** «من ٣ ساعات» for a booking still waiting on the admin. */
function pendingAge(iso?: string): string {
  if (!iso) return "";
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  const ar = (n: number) => n.toLocaleString("ar-EG");
  if (m < 60) return `من ${ar(Math.max(1, m))} دقيقة`;
  if (m < 1440) { const h = Math.floor(m / 60); return h === 1 ? "من ساعة" : h === 2 ? "من ساعتين" : `من ${ar(h)} ساعات`; }
  const d = Math.floor(m / 1440); return d === 1 ? "من يوم" : d === 2 ? "من يومين" : `من ${ar(d)} أيام`;
}

function BookingDetail({ b, onClose, act }: { b: BK | undefined; onClose: () => void; act: (id: number, s: string) => void }) {
  if (!b) return null;
  const price = Number(b.therapy_session?.price || 0), paid = b.payment_status === "paid", dep = !!Number(b.is_deposit);
  const amt = Number(b.payment_amount || 0);
  const pay = paid
    ? { tone: "ok", icon: "circle-check", t: dep ? `عربون مدفوع ${moneyL(amt)}` : `مدفوع أونلاين ${moneyL(amt)}`, sub: `${PAYCH[b.payment_channel || ""] || "أونلاين"}${b.paid_at ? " · " + dateL(b.paid_at, { dateStyle: "medium", timeStyle: "short" }) : ""} · اتأكد الحجز تلقائي بدون تأكيد من الدكتور${dep && price > amt ? ` · المتبقي في المركز ${moneyL(price - amt)}` : ""}` }
    : b.payment_status === "pending" ? { tone: "warn", icon: "hourglass-half", t: "في انتظار الدفع", sub: `${dep ? "عربون " + moneyL(amt) + " · " : ""}لو ما اتدفعش في المدة المحددة الميعاد بيتحرر.` }
    : b.payment_status === "failed" || b.payment_status === "expired" ? { tone: "danger", icon: "circle-xmark", t: b.payment_status === "failed" ? "الدفع فشل" : "انتهت مهلة الدفع", sub: "الحجز اتلغى وسلوت الميعاد رجع متاح." }
    : { tone: "mute", icon: "store", t: "الدفع في المركز", sub: price ? `المطلوب ${moneyL(price)} وقت الجلسة` : "" };
  const conds = list(b.conditions), goals = list(b.goals);
  const tone: Record<string, string> = { pending: "warn", confirmed: "ok", completed: "mute", cancelled: "danger" };
  const row = (k: string, v: ReactNode) => v ? <div className="dt-r"><span className="muted">{k}</span><b>{v}</b></div> : null;
  return <BottomSheet label="تفاصيل الحجز" onClose={onClose}>
      <h3 className="sh-name">{b.user?.name || b.guest_name}</h3>
      <p className="muted" style={{ margin: "0 0 12px" }} dir="ltr"><bdi>{b.booking_ref}</bdi></p>
      <div className={"notice " + (pay.tone === "ok" ? "ok" : pay.tone === "danger" ? "err" : "")} style={{ marginBottom: 12 }}><I n={pay.icon} /><span><b>{pay.t}</b><br /><span style={{ fontSize: 14 }}>{pay.sub}</span></span></div>
      {b.refund_status === "review" ? <div className="notice err" style={{ marginBottom: 12 }}><I n="circle-exclamation" /><span>دفعة وصلت متأخر بعد ما الحجز اتلغى أو انتهت مهلته. الموعد ما رجعش. محتاجة مراجعة منك (رد الفلوس أو حجز جديد للعميل).</span></div> : null}
      {b.refund_status === "due" ? <div className="notice err" style={{ marginBottom: 12 }}><I n="circle-exclamation" /><span>استرداد مستحق: {moneyL(Number(b.refund_amount))}</span></div> : null}
      {b.proof_uploaded_at ? <div style={{ marginBottom: 12 }} data-testid="proof-box"><p className="muted" style={{ margin: "0 0 6px" }}><I n="image" /> صورة التحويل (اترفعت {fmtDateL(b.proof_uploaded_at.slice(0, 10))})</p><ProofImage id={b.id} at={b.proof_uploaded_at} /></div> : b.status === "pending" ? <p className="notice" style={{ marginBottom: 12 }}><I n="hourglass-half" /> لسه العميل ما رفعش صورة التحويل.</p> : null}
      {row("الخدمة", clean(b.therapy_session?.name_ar))}
      {row("الميعاد", <span>{fmtDateL(b.appointment_date.slice(0, 10))} · <bdi>{fmtTimeL(b.appointment_start.slice(0, 5))}</bdi></span>)}
      {row("الدكتور", b.specialist?.name)}
      {row("السعر", price ? <bdi>{moneyL(price)}</bdi> : "")}
      {row("الحالة", <span className={"tag " + (tone[b.status] || "mute")}>{b.awaiting_email ? "بانتظار التأكيد" : { pending: "قيد المراجعة", confirmed: "مؤكد", completed: "مكتمل", cancelled: "ملغي" }[b.status]}</span>)}
      {row("الموبايل", <a href={`tel:${b.user?.phone || b.guest_phone}`}><bdi>{b.user?.phone || b.guest_phone}</bdi></a>)}
      {row("الإيميل", b.user?.email ? <span dir="ltr"><bdi>{b.user.email}</bdi></span> : "")}
      {row("العميل", b.user ? "حساب مسجّل" : "حجز ضيف (من غير حساب)")}
      {row("السن / الوزن", b.user?.age || b.user?.weight ? `${b.user?.age ? numL(b.user.age) + " سنة" : ""}${b.user?.age && b.user?.weight ? " · " : ""}${b.user?.weight ? numL(b.user.weight) + " كجم" : ""}` : "")}
      {row("الحالات الصحية", conds.join("، "))}
      {row("الهدف", goals.join("، "))}
      {row("بياخد مميعات دم", Number(b.blood_thinner) ? "أيوه" : "")}
      {row("ملاحظات", b.notes)}
      <div className="row sh-acts">
        {b.status === "pending" ? <button className="btn" data-testid="confirm-booking" onClick={() => { act(b.id, "confirmed"); onClose(); }}>تأكيد الحجز</button> : null}
        {b.status === "confirmed" ? <button className="btn" onClick={() => { act(b.id, "completed"); onClose(); }}>تمت الجلسة</button> : null}
        {["pending", "confirmed"].includes(b.status) ? <button className="btn sec" onClick={() => { act(b.id, "cancelled"); onClose(); }}>إلغاء الحجز</button> : null}
        <button className="btn sec" onClick={onClose}>إغلاق</button></div>
  </BottomSheet>;
}

const STATUS_CHIPS: [string, string][] = [["", "الكل"], ["pending", "قيد المراجعة"], ["confirmed", "مؤكد"], ["completed", "مكتمل"], ["cancelled", "ملغي"]];
const PAY_CHIPS: [string, string][] = [["", "الكل"], ["paid", "مدفوع أونلاين"], ["center", "في المركز"], ["unpaid", "غير مدفوع"]];
function Bookings() {
  const ask = useConfirm();
  const [bulk, setBulk] = useState<number[]>([]);
  const today0 = new Date().toLocaleDateString("en-CA");
  const [view, setView] = useState("upcoming"); const [date, setDate] = useState(today0); const [qLive, setQLive] = useState(""); const [q, setQ] = useState("");
  const [fOpen, setFOpen] = useState(false); const [dView, setDV] = useState("upcoming"); const [dDate, setDD] = useState(today0); const [dSt, setDS] = useState(""); const [dPay, setDP] = useState("");
  const [st, setSt] = useState(""); const [pay, setPay] = useState("");
  useEffect(() => { const t = setTimeout(() => setQ(qLive), 400); return () => clearTimeout(t); }, [qLive]);
  const path = useMemo(() => { const p = new URLSearchParams(); if (view === "upcoming") p.set("scope", "upcoming"); if (view === "day") p.set("date", date); if (q.trim()) p.set("q", q.trim()); if (st) p.set("status", st); if (pay) p.set("payment", pay); const s = p.toString(); return "/bookings" + (s ? "?" + s : ""); }, [view, date, q, st, pay]);
  const { d, err, load } = useLoad<{ data: BK[]; total: number }>(path);
  const [e2, setE] = useState(""); const [sel, setSel] = useState<number | null>(null);
  const set = async (id: number, status: string) => { try { await api.put(`/bookings/${id}`, { status }); load(); } catch (x) { setE(errorText(x)); } };
  const del = async (b: BK) => {
    const paid = b.payment_status === "paid";
    if (!(await ask({
      title: `حذف الحجز ${b.booking_ref}؟`,
      body: paid
        ? `الحجز ده مدفوع (${moneyL(Number(b.payment_amount))}). الحذف هيخفيه من القايمة بس، سجل الدفع بيفضل موجود، والاسترداد بيتم حسب سياسة الاسترداد مش لوحده.`
        : "حذف مؤقت، بيتخزن في السجل وممكن يترجع.",
      confirmText: "حذف", danger: true,
    }))) return;
    try { await api.delete(`/bookings/${b.id}`); load(); } catch (x) { setE(errorText(x)); }
  };
  const delMany = async () => {
    if (!bulk.length) return;
    const anyPaid = rows.some((b) => bulk.includes(b.id) && b.payment_status === "paid");
    if (!(await ask({
      title: `حذف ${arCount(bulk.length, { one: "حجز", two: "حجزين", few: "حجوزات", many: "حجزًا" })}؟`,
      body: anyPaid ? "فيه حجوزات مدفوعة ضمن المحدد. الحذف بيخفيها من القايمة بس، وسجل الدفع بيفضل موجود." : "حذف مؤقت، بيتخزن في السجل وممكن يترجع.",
      confirmText: "حذف المحدد", danger: true,
    }))) return;
    try { for (const id of bulk) await api.delete(`/bookings/${id}`); setBulk([]); load(); } catch (x) { setE(errorText(x)); load(); }
  };
  const toggleBulk = (id: number) => setBulk((v) => v.includes(id) ? v.filter((x) => x !== id) : [...v, id]);
  const filtered = !!(q.trim() || st || pay || view !== "upcoming");
  const nActive = (st ? 1 : 0) + (pay ? 1 : 0) + (view !== "upcoming" ? 1 : 0);
  const dayLabel = view === "upcoming" ? "القادمة" : view === "all" ? "كل الأيام" : date === today0 ? "النهارده" : dateL(date + "T12:00:00", { weekday: "long", day: "numeric", month: "long" });
  const openFilters = () => { setDV(view); setDD(date); setDS(st); setDP(pay); setFOpen(true); };
  if (err) return <Msg err={err} />;
  if (!d) return <div className="card sk" style={{ height: 160 }} />;
  const rows = d.data;
  const count = (s: string) => rows.filter((b) => b.status === s).length;
  const today = new Date().toLocaleDateString("en-CA");
  const stats = [
    { label: "إجمالي النتايج", value: d.total, icon: "calendar-days", tone: "teal" },
    { label: "بانتظار التأكيد", value: count("pending"), icon: "hourglass-half", tone: "amber" },
    { label: "حجوزات مؤكدة", value: count("confirmed"), icon: "circle-check", tone: "green" },
    { label: "حجوزات النهارده", value: rows.filter((b) => b.appointment_date.slice(0, 10) === today).length, icon: "calendar-day", tone: "navy" },
  ];
  const tone: Record<string, string> = { pending: "warn", confirmed: "ok", completed: "mute", cancelled: "danger" };
  return (<div className="bk"><Msg err={e2} />
    <div className="adx-stats">{stats.map((s) => <div className="adx-stat" data-tone={s.tone} key={s.label}><span className="adx-stat-ic"><I n={s.icon} /></span><div><b>{numL(s.value)}</b><small>{s.label}</small></div></div>)}</div>
    <div className="adx-sec"><h2>الحجوزات</h2></div>
    <div className="card flt">
      <div className="flt-bar">
        <div className="flt-search"><I n="magnifying-glass" /><input value={qLive} onChange={(x) => setQLive(x.target.value)} placeholder="بحث بالاسم أو الموبايل أو رقم الحجز" aria-label="بحث في الحجوزات" /></div>
        <button type="button" className="flt-btn" onClick={openFilters} aria-label="فلتر الحجوزات" aria-haspopup="dialog"><I n="filter" />{nActive ? <span className="flt-badge">{numL(nActive)}</span> : null}</button>
      </div>
      <div className="flt-strip">
        <button type="button" className="flt-day" onClick={openFilters}><I n="calendar" />{dayLabel}</button>
        <span className="flt-count muted">{arCount(d.total, { one: "نتيجة", two: "نتيجتان", few: "نتائج", many: "نتيجة" })}</span>
      </div>
      {st || pay ? <div className="flt-active">
        {st ? <button type="button" className="cb" onClick={() => setSt("")}>{STATUS_CHIPS.find(([v]) => v === st)?.[1]}<I n="xmark" /></button> : null}
        {pay ? <button type="button" className="cb" onClick={() => setPay("")}>{PAY_CHIPS.find(([v]) => v === pay)?.[1]}<I n="xmark" /></button> : null}
      </div> : null}
    </div>
    {fOpen ? <BottomSheet label="فلتر الحجوزات" onClose={() => setFOpen(false)}>
      <div className="flt-sheet">
        <div className="flt-sh-head"><h3>فلتر الحجوزات</h3><button type="button" className="btn sm ghost ic" aria-label="قفل" onClick={() => setFOpen(false)}><I n="xmark" /></button></div>
        <div className="flt-group"><span className="flt-lbl">اليوم</span><div className="pills">
          <button type="button" className="cb" aria-pressed={dView === "upcoming"} onClick={() => setDV("upcoming")}>القادمة</button>
          <button type="button" className="cb" aria-pressed={dView === "day" && dDate === today0} onClick={() => { setDV("day"); setDD(today0); }}>النهارده</button>
          <button type="button" className="cb" aria-pressed={dView === "all"} onClick={() => setDV("all")}>كل الأيام</button>
          <span className={"flt-day" + (dView === "day" && dDate !== today0 ? " on" : "")}><input type="date" className="flt-date-inp" value={dView === "day" ? dDate : ""} onChange={(x) => { setDV("day"); setDD(x.target.value); }} aria-label="اختيار يوم معين" /><I n="calendar" />{dView === "day" && dDate !== today0 ? dateL(dDate + "T12:00:00", { day: "numeric", month: "long" }) : "يوم معين"}</span>
        </div></div>
        <div className="flt-group"><span className="flt-lbl">الحالة</span><div className="pills">{STATUS_CHIPS.map(([v, l]) => <button key={v} type="button" className="cb" aria-pressed={dSt === v} onClick={() => setDS(v)}>{l}</button>)}</div></div>
        <div className="flt-group"><span className="flt-lbl">الدفع</span><div className="pills">{PAY_CHIPS.map(([v, l]) => <button key={v} type="button" className="cb" aria-pressed={dPay === v} onClick={() => setDP(v)}>{l}</button>)}</div></div>
        <div className="flt-foot2"><button type="button" className="btn ghost" onClick={() => { setView("upcoming"); setDate(today0); setSt(""); setPay(""); setFOpen(false); }}>مسح</button><button type="button" className="btn" onClick={() => { setView(dView); setDate(dDate); setSt(dSt); setPay(dPay); setFOpen(false); }}>تطبيق</button></div>
      </div>
    </BottomSheet> : null}
    {bulk.length ? <div className="card bulk-bar"><span><b>{numL(bulk.length)}</b> متحدد</span><span className="row" style={{ gap: 8 }}>
      <button type="button" className="btn sm danger" onClick={delMany}><I n="trash" />حذف المحدد</button>
      <button type="button" className="btn sm ghost" onClick={() => setBulk([])}>إلغاء التحديد</button></span></div> : null}
    {!rows.length ? <div className="state"><span className="ic"><I n="calendar" /></span><h3>{filtered ? "مفيش نتايج للفلاتر دي" : "مفيش حجوزات لسه"}</h3></div> : rows.map((b) => (
    <article className="card bk tappable" key={b.id} onClick={(e) => { if ((e.target as HTMLElement).closest("button,a,input,label")) return; setSel(b.id); }}><div className="h"><label className="bulk-check" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={bulk.includes(b.id)} onChange={() => toggleBulk(b.id)} aria-label={`تحديد حجز ${b.user?.name || b.guest_name}`} /></label><button type="button" className="bk-open" onClick={() => setSel(b.id)} aria-label={`تفاصيل حجز ${b.user?.name || b.guest_name}`}><h3>{b.user?.name || b.guest_name} <I n="chevron-left" /></h3></button>{b.payment_status === "paid" ? <span className="tag ok" title="مدفوع أونلاين"><I n="circle-check" /> {b.is_deposit ? "عربون مدفوع" : "مدفوع"}</span> : null}<span className={"tag " + (tone[b.status] || "mute")}>{b.awaiting_email ? "بانتظار التأكيد" : { pending: "قيد المراجعة", confirmed: "مؤكد", completed: "مكتمل", cancelled: "ملغي" }[b.status]}</span></div>
      <div className="meta"><span>{clean(b.therapy_session?.name_ar)}</span><span>{fmtDateL(b.appointment_date.slice(0, 10))} · <bdi>{fmtTimeL(b.appointment_start.slice(0, 5))}</bdi></span><span><bdi>{b.user?.phone || b.guest_phone}</bdi></span>{b.specialist ? <span>{b.specialist.name}</span> : null}<span dir="ltr"><bdi>{b.booking_ref}</bdi></span></div>
      {b.payment_status === "paid" ? <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}><I n="circle-check" /> مدفوع أونلاين ({{ card: "كارت", wallet: "محفظة", instapay: "إنستا باي" }[b.payment_channel || ""] || ""}) · {moneyL(Number(b.payment_amount))}</p> : b.payment_status === "pending" ? <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>في انتظار الدفع الأونلاين</p> : null}
      {b.status === "pending" ? <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }} data-testid="pending-age"><I n="hourglass-half" /> بانتظار مراجعتك {pendingAge(b.created_at)}{b.proof_uploaded_at ? " · الصورة وصلت" : " · من غير صورة"}</p> : null}
      {b.refund_status === "review" ? <div className="notice err" style={{ marginTop: 8 }}><I n="circle-exclamation" /><span>دفعة وصلت متأخر وتحتاج مراجعتك (افتح الحجز).</span></div> : null}
      {b.refund_status === "due" ? <div className="notice err" style={{ marginTop: 8 }}><I n="circle-exclamation" /><span>استرداد مستحق للعميل: {moneyL(Number(b.refund_amount))} <button className="btn sm" onClick={async () => { try { await api.post(`/admin/bookings/${b.id}/refund-done`); load(); } catch (x) { setE(errorText(x)); } }}>تم الاسترداد</button></span></div> : b.refund_status === "refunded" ? <p className="muted" style={{ fontSize: 14 }}>تم استرداد {moneyL(Number(b.refund_amount))}</p> : null}
      <div className="act">{b.status === "pending" ? <button className="btn sm" onClick={() => set(b.id, "confirmed")}>تأكيد</button> : null}{b.status === "confirmed" ? <button className="btn sm" onClick={() => set(b.id, "completed")}>تمت الجلسة</button> : null}
        {["pending", "confirmed"].includes(b.status) ? <button className="btn sm ghost" onClick={() => set(b.id, "cancelled")}>إلغاء</button> : null}
        <button className="btn sm ghost" aria-label={`حذف حجز ${b.user?.name || b.guest_name}`} onClick={() => del(b)}><I n="trash" /></button></div></article>))}{sel ? <BookingDetail b={rows.find((x) => x.id === sel)} onClose={() => setSel(null)} act={set} /> : null}</div>);
}

function Services() {
  const confirmSave = useConfirmSave();
  const ask = useConfirm();
  const { d, err, load } = useLoad<Service[]>("/all-sessions");
  const empty = { id: 0, name: "", name_ar: "", price: "", deposit_amount: "", duration_minutes: "60", category: "", description: "" };
  const [f, setF] = useState<typeof empty | null>(null); const [m, setM] = useState(""); const [e, setE] = useState(""); const [file, setFile] = useState<File | null>(null);
  const save = async () => { if (!(await confirmSave())) return;
    setE(""); try {
      const image_path = file ? await upload(file) : undefined;
      const body = { name: f!.name_ar, name_ar: f!.name_ar, price: Number(f!.price), deposit_amount: Number(f!.deposit_amount) || null, duration_minutes: Number(f!.duration_minutes), category: f!.category || null, description: f!.description || null, ...(image_path ? { image_path } : {}) };
      await (f!.id ? api.put(`/sessions/${f!.id}`, body) : api.post("/sessions", body)); setM("تم الحفظ."); setF(null); setFile(null); load();
    } catch (x) { setE(errorText(x)); }
  };
  const del = async (s: Service) => { if (!(await ask({ title: `حذف "${clean(s.name_ar)}"؟`, body: "الخدمة هتتشال من صفحة الحجز. الحجوزات القديمة بتفضل في السجل.", confirmText: "حذف", danger: true }))) return; try { await api.delete(`/sessions/${s.id}`); load(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  const sheet = f ? <BottomSheet label={f.id ? "تعديل خدمة" : "خدمة جديدة"} onClose={() => { setF(null); setFile(null); }}><div className="bk"><Msg err={e} /><Fld id="s-n" label="اسم الخدمة" v={f.name_ar} set={(v) => setF({ ...f, name_ar: v })} /><Fld id="s-p" label="السعر (ج.م)" v={String(f.price)} set={(v) => setF({ ...f, price: v })} inputMode="numeric" dir="ltr" /><Fld id="s-dep" label="عربون الحجز لهذه الخدمة (ج.م، لو العربون لكل خدمة)" v={String(f.deposit_amount ?? "")} set={(v) => setF({ ...f, deposit_amount: v.replace(/[^\d]/g, "") })} inputMode="numeric" dir="ltr" />
    <Fld id="s-d" label="المدة بالدقايق" v={String(f.duration_minutes)} set={(v) => setF({ ...f, duration_minutes: v })} inputMode="numeric" dir="ltr" /><div className="fld"><label htmlFor="s-c">التصنيف</label><select id="s-c" className="inp" value={f.category || ""} onChange={(x) => setF({ ...f, category: x.target.value })}><option value="">بدون تصنيف</option>{Object.entries(CAT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
    <div className="fld"><label htmlFor="s-t">الوصف</label><textarea id="s-t" className="inp" value={f.description || ""} onChange={(x) => setF({ ...f, description: x.target.value })} /></div>
    <div className="fld"><span className="flbl">صورة (اختياري)</span><FilePick file={file} set={setFile} /></div>
    <div className="row"><button className="btn" onClick={save}>حفظ</button><button className="btn ghost" onClick={() => { setF(null); setFile(null); }}>رجوع</button></div></div></BottomSheet> : null;
  return (<div className="bk"><Msg ok={m} err={e} /><button className="btn" onClick={() => { setM(""); setE(""); setF(empty); }}><I n="plus" />خدمة جديدة</button>{sheet}
    {d.map((s) => <article className="card" key={s.id} style={{ display: "flex", gap: 12, alignItems: "center" }}>{own(s.image_url || s.icon_url) ? <img className="simg" src={own(s.image_url || s.icon_url)!} width={48} height={48} alt="" /> : null}
      <div style={{ flex: 1 }}><b>{clean(s.name_ar)}</b><div className="muted" style={{ fontSize: 14 }}>{moneyL(s.price)} · {s.duration_minutes} د</div></div>
      <button className="btn sm sec" onClick={() => setF({ id: s.id, name: s.name, name_ar: s.name_ar, price: String(s.price), deposit_amount: s.deposit_amount ? String(s.deposit_amount) : "", duration_minutes: String(s.duration_minutes), category: s.category || "", description: s.description || "" })}>تعديل</button>
      <button className="btn sm ghost" onClick={() => del(s)} aria-label="حذف"><I n="trash" /></button></article>)}</div>);
}

function Schedule() {
  const confirmSave = useConfirmSave();
  const { d, err } = useLoad<{ day_of_week: number; start_time: string; end_time: string; slot_duration: number; is_active: boolean; audience?: "all" | "men" | "women" }[]>("/admin/work-schedule");
  type Row = NonNullable<typeof d>[number];
  const N = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const [full, setFull] = useState<Row[]>([]); const [m, setM] = useState(""); const [e, setE] = useState("");
  useEffect(() => { if (d) setFull(N.map((_, i) => d.find((r) => r.day_of_week === i) || { day_of_week: i, start_time: "12:00:00", end_time: "22:00:00", slot_duration: 60, is_active: false, audience: "all" })); }, [d]);
  const up = (i: number, p: Partial<Row>) => setFull((cur) => cur.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const save = async () => { if (!(await confirmSave())) return; setE(""); setM(""); try { await api.put("/admin/work-schedule", { schedules: full.map((r) => ({ ...r, audience: r.audience || "all", start_time: r.start_time.slice(0, 5), end_time: r.end_time.slice(0, 5) })) }); setM("تم حفظ المواعيد."); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><Msg ok={m} err={e} />{full.map((r, i) => <div className="card" key={i} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, alignItems: "center" }}>
    <b>{N[i]}</b><button className="sw" style={{ width: "auto" }} role="switch" aria-checked={r.is_active} onClick={() => up(i, { is_active: !r.is_active })}><span>{r.is_active ? "شغال" : "إجازة"}</span><span className="knob" /></button>
    {r.is_active ? <div className="row" style={{ gridColumn: "1/-1" }}><input className="inp" type="time" dir="ltr" value={r.start_time.slice(0, 5)} onChange={(x) => up(i, { start_time: x.target.value })} /><input className="inp" type="time" dir="ltr" value={r.end_time.slice(0, 5)} onChange={(x) => up(i, { end_time: x.target.value })} /></div> : null}
    {r.is_active ? <div style={{ gridColumn: "1/-1" }}><span className="flbl">اليوم ده لمين؟</span>
      <div className="seg" role="radiogroup" aria-label={`جمهور يوم ${N[i]}`}>{([["all", "للجميع"], ["men", "رجال فقط"], ["women", "سيدات فقط"]] as const).map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={(r.audience || "all") === v} onClick={() => up(i, { audience: v })}>{l}</button>)}</div></div> : null}</div>)}
    <p className="muted">اليوم المخصص للرجال أو للسيدات بيظهر للعميل في صفحة الحجز، ومش بيقبل حجز من الجنس التاني.</p>
    <button className="btn" onClick={save}>حفظ المواعيد</button></div>);
}

const SOC_TYPES: [string, string][] = [["facebook", "فيسبوك"], ["instagram", "إنستجرام"], ["tiktok", "تيك توك"], ["youtube", "يوتيوب"], ["x", "X (تويتر)"], ["other", "رابط آخر"]];
function CenterEdit({ onDone }: { onDone: () => void }) {
  const confirmSave = useConfirmSave();
  const { d, err } = useLoad<Center>("/admin/center");
  const [f, setF] = useState<Record<string, string>>({}); const [m, setM] = useState(""); const [e, setE] = useState(""); const [socials, setSocials] = useState<{ type: string; url: string; label: string }[]>([]); const [hero, setHero] = useState<string | null>(null); const [heroUrl, setHeroUrl] = useState<string | null>(null);
  useEffect(() => { if (d) { setSocials((d.socials || []).map((x) => ({ type: x.type, url: x.url, label: x.label || "" }))); setHero((d.content?.hero_image as string) || null); setHeroUrl((d.content?.hero_image_url as string) || null); setF({ name: d.name || "", name_ar: d.name_ar || "", tagline: d.tagline || "", description: d.description || "", phone: d.phone || "", whatsapp: d.whatsapp || "", vodafone_number: d.vodafone_number || "", payment_note: d.payment_note || "", pay_mode: d.pay_mode || "full", pay_deposit: d.pay_deposit ? String(d.pay_deposit) : "", email: d.email || "", address: d.address || "", city: d.city || "", map_url: d.map_url || "" }); } }, [d]);
  const save = async () => { if (!(await confirmSave())) return; setE(""); setM(""); try { const b: Record<string, unknown> = {}; Object.entries(f).forEach(([k, v]) => { b[k] = v === "" && k !== "name" ? null : v; }); b.content = { ...(d?.content || {}), hero_image: hero }; b.socials = socials.filter((x) => x.url.trim()).map((x) => ({ type: x.type, url: /^https?:\/\//i.test(x.url.trim()) ? x.url.trim() : `https://${x.url.trim()}`, ...(x.type === "other" && x.label.trim() ? { label: x.label.trim() } : {}) })); await api.put("/admin/center", b); onDone(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  const t = (k: string, label: string, x: object = {}) => <Fld key={k} id={`c-${k}`} label={label} v={f[k] || ""} set={(v) => setF({ ...f, [k]: v })} {...x} />;
  return (<div className="card"><Msg ok={m} err={e} />{t("name", "اسم المركز (EN)", { dir: "ltr" })}{t("name_ar", "اسم المركز (عربي)")}{t("tagline", "شعار قصير")}
    <div className="fld"><label htmlFor="c-d">نبذة عن المركز</label><textarea id="c-d" className="inp" value={f.description || ""} onChange={(x) => setF({ ...f, description: x.target.value })} /></div>
    {t("phone", "التليفون", { dir: "ltr" })}{t("whatsapp", "واتساب", { dir: "ltr" })}{t("email", "الإيميل", { dir: "ltr", autoComplete: "off", type: "text", inputMode: "email" })}{t("vodafone_number", "رقم فودافون كاش (بيظهر للعميل بعد الحجز)", { dir: "ltr", inputMode: "tel" })}<div className="fld"><label htmlFor="c-pm">اللي العميل بيحوّله</label><select id="c-pm" className="inp" value={f.pay_mode || "full"} onChange={(x) => setF({ ...f, pay_mode: x.target.value })}><option value="full">سعر الجلسة كامل</option><option value="fixed">عربون بمبلغ ثابت</option></select></div>{(f.pay_mode || "full") === "fixed" ? t("pay_deposit", "مبلغ العربون (ج.م)", { dir: "ltr", inputMode: "decimal" }) : null}{t("payment_note", "نص تعليمات الدفع (اختياري). اكتب {number} مكان الرقم و{amount} مكان المبلغ. لو فاضي بيظهر: ادفع {amount} فودافون كاش على الرقم {number} عشان نأكد حجزك، وارفع صورة التحويل هنا.")}{t("city", "المدينة")}{t("address", "العنوان")}{t("map_url", "رابط الخريطة", { dir: "ltr" })}
    <div className="fld"><span className="flbl">صورة الصفحة الرئيسية (بنفس الشكل والستايل)</span>
      {own(heroUrl) ? <span className="hero-prev"><img src={own(heroUrl)!} alt="" /></span> : <p className="muted" style={{ fontSize: 14 }}>مفيش صورة. بتظهر الصورة الافتراضية.</p>}
      <label className="btn sec fpick-btn" style={{ cursor: "pointer", justifySelf: "start" }}><I n="image" />{hero ? "غيّر الصورة" : "اختيار صورة"}<input type="file" accept="image/*" hidden aria-label="صورة الصفحة الرئيسية" onChange={async (x) => { const fl = x.target.files?.[0]; if (!fl) return; setE(""); try { const r = await api.post<{ path: string; url: string }>("/admin/upload", (() => { const fd = new FormData(); fd.append("file", fl); return fd; })()); setHero(r.data.path); setHeroUrl(r.data.url); setM("اضغط حفظ عشان الصورة تظهر."); } catch (er) { setE(errorText(er)); } x.target.value = ""; }} /></label>
      {hero ? <button type="button" className="btn sm ghost" onClick={() => { setHero(null); setHeroUrl(null); setM("اضغط حفظ."); }}><I n="trash" />إزالة الصورة</button> : null}</div>
    <div className="soc-ed"><span className="flbl">روابط التواصل (بتظهر في أسفل الموقع)</span>
      {socials.map((x, i) => <div className="soc-row" key={i}>
        <select className="inp" aria-label="نوع الرابط" value={x.type} onChange={(e) => setSocials(socials.map((y, j) => j === i ? { ...y, type: e.target.value } : y))}>{SOC_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <input className="inp" dir="ltr" inputMode="url" placeholder="https://" aria-label="الرابط" value={x.url} onChange={(e) => setSocials(socials.map((y, j) => j === i ? { ...y, url: e.target.value } : y))} />
        {x.type === "other" ? <input className="inp" placeholder="اسم الرابط (مثال: موقعنا)" aria-label="اسم الرابط" maxLength={60} value={x.label} onChange={(e) => setSocials(socials.map((y, j) => j === i ? { ...y, label: e.target.value } : y))} /> : null}
        <button type="button" className="btn sm ghost" aria-label="حذف الرابط" onClick={() => setSocials(socials.filter((_, j) => j !== i))}><I n="trash" /></button></div>)}
      {socials.length < 12 ? <button type="button" className="btn sm sec" onClick={() => setSocials([...socials, { type: socials.some((y) => y.type === "facebook") ? (socials.some((y) => y.type === "instagram") ? "other" : "instagram") : "facebook", url: "", label: "" }])}><I n="plus" />إضافة رابط</button> : null}</div>
    <p className="muted" style={{ marginTop: 14 }}>شكل المركز (الثيم) بيحدده مسؤول المنصة.</p>
    <div style={{ display: "flex", gap: 8 }}><button className="btn" onClick={save}>حفظ</button><button className="btn sec" onClick={onDone}>إلغاء</button></div></div>);
}

type WorkRow = { id: number; title: string; client: string | null; work_date: string | null; category: string; description: string | null; result: string | null; image_path: string | null; image_url: string | null; video_path: string | null; video_url: string | null; is_published: boolean };
const WORK_CATS: [string, string][] = [["case", "حالة"], ["team", "فريق"], ["event", "فعالية"], ["corp", "شركات"], ["course", "دورة"]];

/** Centre details: read-only first, the form opens with تعديل. */
function CenterForm() {
  const { d, err, load } = useLoad<Center>("/admin/center");
  const [editing, setEditing] = useState(false); const [ok, setOk] = useState("");
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  if (editing) return <CenterEdit onDone={() => { setEditing(false); setOk("تم الحفظ."); load(); }} />;
  const hero = (d.content?.hero_image_url as string) || null;
  const rows: [string, string | null | undefined][] = [["اسم المركز (EN)", d.name], ["اسم المركز (عربي)", d.name_ar], ["شعار قصير", d.tagline], ["نبذة عن المركز", d.description], ["التليفون", d.phone], ["واتساب", d.whatsapp], ["الإيميل", d.email], ["رقم فودافون كاش", d.vodafone_number], ["المبلغ المطلوب", d.pay_mode === "fixed" ? `عربون ${d.pay_deposit ?? ""} ج.م` : "سعر الجلسة كامل"], ["نص تعليمات الدفع", d.payment_note]];
  return (<div className="card"><Msg ok={ok} err="" />
    <dl className="prof-dl">{rows.map(([l, v]) => <div key={l}><dt>{l}</dt><dd dir="auto">{v || <span className="muted">غير محدد</span>}</dd></div>)}
      <div><dt>صورة الصفحة الرئيسية</dt><dd>{own(hero) ? <span className="hero-prev"><img src={own(hero)!} alt="" /></span> : <span className="muted">الصورة الافتراضية</span>}</dd></div>
      <div><dt>روابط التواصل</dt><dd>{(d.socials || []).length ? (d.socials || []).map((x) => <div key={x.url} dir="ltr" style={{ textAlign: "start" }}>{(SOC_TYPES.find((t) => t[0] === x.type) || ["", x.label || "رابط"])[1]}: {x.url}</div>) : <span className="muted">لا يوجد</span>}</dd></div></dl>
    <button className="btn" onClick={() => { setOk(""); setEditing(true); }}><I n="pen" />تعديل</button></div>);
}

function Works() {
  const confirmSave = useConfirmSave();
  const ask = useConfirm();
  const { d, err, load } = useLoad<WorkRow[]>("/admin/works");
  const [open, setOpen] = useState(false); const [edit, setEdit] = useState<WorkRow | null>(null);
  const [f, setF] = useState({ title: "", client: "", work_date: "", category: "case", description: "", result: "", is_published: true });
  const [file, setFile] = useState<File | null>(null); const [e, setE] = useState(""); const [m, setM] = useState("");
  const show = (w: WorkRow | null) => { setEdit(w); setF({ title: w?.title || "", client: w?.client || "", work_date: w?.work_date || "", category: w?.category || "case", description: w?.description || "", result: w?.result || "", is_published: w ? w.is_published : true }); setFile(null); setE(""); setOpen(true); };
  const save = async () => { if (!(await confirmSave())) return;
    setE("");
    try {
      const body: Record<string, unknown> = { title: f.title.trim(), description: f.description.trim() || null, is_published: f.is_published };
      if (file) { const p = await upload(file); if (file.type.startsWith("video/")) { body.video_path = p; body.image_path = null; } else { body.image_path = p; body.video_path = null; } }
      if (edit) await api.put(`/admin/works/${edit.id}`, body); else await api.post("/admin/works", body);
      setOpen(false); load();
    } catch (x) { setE(errorText(x)); }
  };
  const flip = async (w: WorkRow) => { setM(""); try { await api.put(`/admin/works/${w.id}`, { is_published: !w.is_published }); load(); } catch (x) { setM(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  const shown = d.filter((w) => w.is_published).length;
  const catName = (k: string) => WORK_CATS.find(([x]) => x === k)?.[1] || k;
  return (<div className="bk"><div className="card" style={{ display: "flex", gap: 18, justifyContent: "space-around", textAlign: "center" }}>
      <div><b style={{ fontSize: 22 }}>{numL(d.length)}</b><div className="muted">كل الأعمال</div></div>
      <div><b style={{ fontSize: 22 }}>{numL(shown)}</b><div className="muted">ظاهرة للعملاء</div></div>
      <div><b style={{ fontSize: 22 }}>{numL(d.length - shown)}</b><div className="muted">مخفية</div></div></div>
    <button className="btn" onClick={() => show(null)}><I n="plus" />إضافة عمل</button><Msg err={m} />
    {open ? <BottomSheet label={edit ? "تعديل العمل" : "إضافة عمل"} onClose={() => setOpen(false)}><div className="bk"><Msg err={e} />
      <FilePick file={file} set={setFile} video label="اختيار صورة أو فيديو" />
      {edit && (edit.image_url || edit.video_url) && !file ? (edit.video_url ? <video src={own(edit.video_url) || ""} muted preload="metadata" style={{ width: 96, borderRadius: 10 }} /> : <img className="simg" src={own(edit.image_url) || ""} style={{ width: 64, height: 64 }} alt="" />) : null}
      <Fld id="w-t" label="العنوان" v={f.title} set={(v) => setF({ ...f, title: v })} maxLength={255} />
      <div className="fld"><label htmlFor="w-x">النص (اختياري)</label><textarea id="w-x" className="inp" value={f.description} onChange={(x) => setF({ ...f, description: x.target.value })} /></div>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={f.is_published} onChange={(x) => setF({ ...f, is_published: x.target.checked })} />ظاهر للعملاء</label>
      <button className="btn" disabled={f.title.trim().length < 2} onClick={save}>{edit ? "حفظ" : <><I n="plus" />إضافة</>}</button></div></BottomSheet> : null}
    {d.length === 0 ? <p className="muted">لسه مفيش أعمال. أضف أول عمل.</p> : null}
    {d.map((w) => <article className="card" key={w.id} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", opacity: w.is_published ? 1 : 0.65 }}>
      {own(w.image_url) ? <img className="simg" src={own(w.image_url)!} style={{ width: 56, height: 56 }} alt="" /> : w.video_url ? <span className="simg" style={{ width: 56, height: 56, display: "grid", placeItems: "center" }}><I n="video" /></span> : <span className="simg" style={{ width: 56, height: 56, display: "grid", placeItems: "center" }}><I n="briefcase" /></span>}
      <div style={{ flex: "1 1 160px", minWidth: 0 }}><b>{w.title}</b><div className="muted" style={{ fontSize: 14, display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        <span className={"tag " + (w.is_published ? "ok" : "mute")}>{w.is_published ? "ظاهر" : "مخفي"}</span>
        <span>التصنيف: {catName(w.category)}</span>
        {w.client ? <span>· {w.client}</span> : null}
        {w.work_date ? <span>· {ymLabel(w.work_date)}</span> : null}
      </div></div>
      <div style={{ display: "flex", gap: 4, marginInlineStart: "auto" }}><button className="btn sm ghost" aria-label={w.is_published ? "إخفاء" : "إظهار"} onClick={() => flip(w)}><I n={w.is_published ? "eye" : "eye-slash"} /></button>
      <button className="btn sm ghost" aria-label="تعديل" onClick={() => show(w)}><I n="pen" /></button>
      <button className="btn sm ghost" aria-label="حذف" onClick={async () => { if (await ask({ title: "حذف العمل؟", confirmText: "حذف", danger: true })) { await api.delete(`/admin/works/${w.id}`); load(); } }}><I n="trash" /></button></div></article>)}</div>);
}

type Testi = { id: number; name: string; role: string | null; text: string; rating: number; is_published: boolean };

function Testimonials() {
  const confirmSave = useConfirmSave();
  const ask = useConfirm();
  const { d, err, load } = useLoad<Testi[]>("/admin/testimonials");
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Testi | null>(null);
  const [name, setName] = useState(""); const [role, setRole] = useState(""); const [text, setText] = useState(""); const [rating, setRating] = useState(5); const [pub, setPub] = useState(true);
  const [e, setE] = useState("");
  const show = (t: Testi | null) => { setEdit(t); setName(t?.name || ""); setRole(t?.role || ""); setText(t?.text || ""); setRating(t?.rating || 5); setPub(t ? t.is_published : true); setE(""); setOpen(true); };
  const save = async () => { if (!(await confirmSave())) return;
    setE("");
    const body = { name: name.trim(), role: role.trim() || null, text: text.trim(), rating, is_published: pub };
    try { if (edit) await api.put(`/admin/testimonials/${edit.id}`, body); else await api.post("/admin/testimonials", body); setOpen(false); load(); } catch (x) { setE(errorText(x)); }
  };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><button className="btn" onClick={() => show(null)}><I n="plus" />إضافة رأي</button>
    {open ? <BottomSheet label={edit ? "تعديل الرأي" : "إضافة رأي"} onClose={() => setOpen(false)}><div className="bk"><Msg err={e} />
      <Fld id="t-n" label="اسم العميل" v={name} set={setName} />
      <Fld id="t-r" label="الوصف (اختياري، مثل: عميل — جلسة حجامة)" v={role} set={setRole} />
      <div className="fld"><label htmlFor="t-t">الرأي</label><textarea id="t-t" className="inp" value={text} onChange={(x) => setText(x.target.value)} /></div>
      <div className="fld"><label>التقييم</label><div style={{ display: "flex", gap: 6 }}>{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} className={`btn sm ${n <= rating ? "" : "sec"}`} aria-label={`${n} من 5`} aria-pressed={n <= rating} onClick={() => setRating(n)}><I n="star" /></button>)}</div></div>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={pub} onChange={(x) => setPub(x.target.checked)} />يظهر في الصفحة الرئيسية</label>
      <button className="btn" disabled={name.trim().length < 2 || text.trim().length < 3} onClick={save}>{edit ? "حفظ" : <><I n="plus" />إضافة</>}</button></div></BottomSheet> : null}
    {d.length === 0 ? <p className="muted">لسه مفيش آراء. أضف أول رأي وهيظهر في الصفحة الرئيسية.</p> : null}
    {d.map((t) => <article className="card" key={t.id} style={{ display: "flex", gap: 12, alignItems: "center" }}>
      <div style={{ flex: 1 }}><b>{t.name}</b> <small className="muted">{"★".repeat(t.rating)}{t.is_published ? "" : " · مخفي"}</small><p className="muted" style={{ margin: "4px 0 0" }}>{t.text}</p></div>
      <button className="btn sm ghost" aria-label="تعديل" onClick={() => show(t)}><I n="pen" /></button>
      <button className="btn sm ghost" aria-label="حذف" onClick={async () => { if (await ask({ title: "حذف الرأي؟", confirmText: "حذف", danger: true })) { await api.delete(`/admin/testimonials/${t.id}`); load(); } }}><I n="trash" /></button></article>)}</div>);
}

type SecItem = Record<string, string>;
type SecData = { title?: string | null; sub?: string | null; items?: SecItem[] | null };
/** key, name, has subtitle, item kind (null = no list), where its own items are managed. */
const HOME_SECS: { k: string; n: string; sub: boolean; items: "why" | "how" | "faq" | "stats" | null; tab?: [string, string]; hide: boolean }[] = [
  { k: "hero", n: "أول الصفحة (العنوان الرئيسي)", sub: true, items: null, hide: false },
  { k: "stats", n: "الأرقام السريعة (4 كروت تحت أول الصفحة)", sub: false, items: "stats", hide: false },
  { k: "services", n: "خدماتنا", sub: true, items: null, tab: ["services", "الخدمات"], hide: true },
  { k: "why", n: "ليه تختارنا؟", sub: true, items: "why", hide: true },
  { k: "how", n: "احجز في ٣ خطوات", sub: true, items: "how", hide: true },
  { k: "team", n: "فريقنا", sub: true, items: null, tab: ["specialists", "المتخصصين"], hide: true },
  { k: "gallery", n: "معرض الأعمال", sub: true, items: null, tab: ["gallery", "المعرض"], hide: true },
  { k: "works", n: "سابقة الأعمال", sub: true, items: null, tab: ["works", "سابقة الأعمال"], hide: true },
  { k: "reviews", n: "آراء عملائنا", sub: true, items: null, tab: ["testimonials", "آراء العملاء"], hide: true },
  { k: "about", n: "من نحن", sub: false, items: null, tab: ["center", "بيانات المركز (النبذة)"], hide: true },
  { k: "faq", n: "أسئلة شائعة", sub: true, items: "faq", hide: true },
  { k: "cta", n: "الدعوة للحجز (آخر الصفحة)", sub: true, items: null, hide: true },
];
const SEC_DEFAULTS: Record<string, [string, string]> = {
  hero: ["جلسات احترافية بأيدي خبراء معتمدين", "رعاية متكاملة للحجامة والعلاج الطبيعي — احجز جلستك في دقيقة واحدة."],
  services: ["خدماتنا", "اختر جلستك واحجز في دقيقة"], why: ["ليه تختارنا؟", "رعاية متكاملة من أول تقييم لحد ما ترجع لنشاطك."],
  how: ["احجز في ٣ خطوات", "من غير مكالمات ولا انتظار — كله أونلاين."], team: ["فريقنا", "أخصائيون معتمدون يهتمون بكل تفصيلة."],
  gallery: ["معرض الأعمال", "لقطات من داخل المركز."], reviews: ["آراء عملائنا", "تجارب حقيقية من ناس اختاروا يبدأوا رحلة الاستشفاء."],
  stats: ["الأرقام السريعة", ""], about: ["من نحن", ""], faq: ["أسئلة شائعة", "كل اللي محتاج تعرفه قبل جلستك."], cta: ["جاهز تبدأ رحلة الاستشفاء؟", "احجز جلستك في دقيقة واحدة، وفريقنا هيتواصل معاك لتأكيد الموعد."],
};
const STAT_LABELS = ["خدمة علاجية", "أخصائي معتمد", "فرع لخدمتك", "سنة خبرة"];
const ITEM_DEFAULTS = { why: HOME_WHY as SecItem[], how: HOME_STEPS as SecItem[], faq: HOME_FAQ as SecItem[], stats: STAT_LABELS.map((d) => ({ t: "", d })) as SecItem[] };

/** Edits one home-page section (title, subtitle, items, hide). `bar` = compact strip shown on top of a section's own page. */
function HomeSection({ k, bar = false }: { k: string; bar?: boolean }) {
  const confirmSave = useConfirmSave();
  const { d, err, load } = useLoad<Center>("/admin/center");
  const [cur, setCur] = useState<(typeof HOME_SECS)[number] | null>(null);
  const [busyK, setBusyK] = useState<string | null>(null); const [title, setTitle] = useState(""); const [sub, setSub] = useState(""); const [items, setItems] = useState<SecItem[]>([]); const [e, setE] = useState(""); const [m, setM] = useState("");
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  const home = ((d.content as Record<string, any> | null)?.home || {}) as Record<string, SecData> & { hidden?: string[] };
  const hidden: string[] = home.hidden || [];
  const put = async (next: Record<string, any>) => { await api.put("/admin/center", { content: { home: next } }); load(); };
  const open = (s: (typeof HOME_SECS)[number]) => {
    const sd = home[s.k] || {}; const df = SEC_DEFAULTS[s.k];
    setCur(s); setE(""); setM(""); setTitle(sd.title || ""); setSub(sd.sub || "");
    setItems(s.items ? (sd.items && sd.items.length ? sd.items : ITEM_DEFAULTS[s.items]).map((x) => ({ ...x })) : []);
    void df;
  };
  const save = async () => { if (!(await confirmSave())) return;
    if (!cur) return; setE("");
    const clean = cur.k === "stats" ? items : (items || []).filter((x) => Object.values(x).some((v) => (v || "").trim()));
    const next = { ...home, [cur.k]: { title: title.trim() || null, sub: sub.trim() || null, ...(cur.items ? { items: clean } : {}) } };
    try { await put(next); setCur(null); } catch (x) { setE(errorText(x)); }
  };
  const toggle = async (k: string) => { const h = hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k]; setBusyK(k); setM(""); try { await put({ ...home, hidden: h }); } catch (x) { setM(errorText(x)); } setBusyK(null); };
  const fields: Record<string, [string, string][]> = { why: [["t", "العنوان"], ["d", "الوصف"]], how: [["t", "العنوان"], ["d", "الوصف"]], faq: [["q", "السؤال"], ["a", "الإجابة"]], stats: [["t", "الرقم (سيبه فاضي لحسابه تلقائياً، مثلاً 12+)"], ["d", "النص تحت الرقم"]] };
  return (<div className="bk">{bar ? null : <p className="muted">أي خانة تسيبها فاضية هيظهر فيها النص الأصلي.</p>}<Msg err={m} />
    {HOME_SECS.filter((s) => s.k === k).map((s) => <article className="card" key={s.k} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", }}>
      <div style={{ flex: 1 }}><small className="muted">{bar ? "نص القسم في الصفحة الرئيسية" : "القسم في الصفحة الرئيسية"}</small><br /><b>{s.n}</b>{hidden.includes(s.k) ? <small className="muted"> · مخفي</small> : null}<div className="muted" style={{ fontSize: 14 }}>{home[s.k]?.title || SEC_DEFAULTS[s.k][0]}</div>{s.sub ? <div className="muted" style={{ fontSize: 13.5 }}>{home[s.k]?.sub || SEC_DEFAULTS[s.k][1]}</div> : null}</div>
      {s.hide ? <button type="button" className={"btn sm sec vis-btn" + (hidden.includes(s.k) ? " off" : " on")} role="switch" aria-checked={!hidden.includes(s.k)} aria-label={`إظهار قسم ${s.n} في الصفحة الرئيسية`} disabled={busyK === s.k} onClick={() => toggle(s.k)}><I n={hidden.includes(s.k) ? "eye-slash" : "eye"} />{hidden.includes(s.k) ? "مخفي · اضغط للإظهار" : "ظاهر · اضغط للإخفاء"}</button> : null}
      <button className="btn sm sec" onClick={() => open(s)}><I n="pen" />تعديل</button>{!bar && s.items ? <ul className="sec-prev" style={{ flexBasis: "100%" }}>{(home[s.k]?.items?.length ? home[s.k]!.items! : ITEM_DEFAULTS[s.items]).map((it, i) => <li key={i}><b>{it.t || it.q}</b><span>{it.d || it.a}</span></li>)}</ul> : null}</article>)}
    {cur ? <BottomSheet label={`تعديل: ${cur.n}`} onClose={() => setCur(null)}><div className="bk"><Msg err={e} />
      {cur.k === "stats" ? null : <Fld id="h-t" label="العنوان" v={title} set={setTitle} maxLength={160} placeholder={SEC_DEFAULTS[cur.k][0]} />}
      {cur.sub ? <Fld id="h-s" label="النص تحت العنوان" v={sub} set={setSub} maxLength={300} placeholder={SEC_DEFAULTS[cur.k][1]} /> : null}
      {cur.items ? <div className="bk">{items.map((it, i) => <div className="card" key={i}>
        {fields[cur.items!].map(([f, l]) => <div className="fld" key={f}><label htmlFor={`h-i${i}${f}`}>{l}</label>{(f === "d" && cur.k !== "stats") || f === "a" ? <textarea id={`h-i${i}${f}`} className="inp" value={it[f] || ""} onChange={(x) => setItems(items.map((y, j) => j === i ? { ...y, [f]: x.target.value } : y))} /> : <input id={`h-i${i}${f}`} className="inp" value={it[f] || ""} onChange={(x) => setItems(items.map((y, j) => j === i ? { ...y, [f]: x.target.value } : y))} />}</div>)}
        {cur.k === "stats" ? null : <button type="button" className="btn sm ghost" aria-label="حذف البند" onClick={() => setItems(items.filter((_, j) => j !== i))}><I n="trash" />حذف البند</button>}</div>)}
        {cur.k !== "stats" && items.length < 12 ? <button type="button" className="btn sm sec" onClick={() => setItems([...items, {}])}><I n="plus" />إضافة بند جديد</button> : null}</div> : null}
      
      <button className="btn" onClick={save}><I n="check" />حفظ</button></div></BottomSheet> : null}</div>);
}

function Gallery() {
  const ask = useConfirm();
  const { d, err, load } = useLoad<{ id: number; type: string; caption: string | null; image_url: string | null; poster_url: string | null }[]>("/admin/gallery");
  const [cap, setCap] = useState(""); const [file, setFile] = useState<File | null>(null); const [e, setE] = useState(""); const [open, setOpen] = useState(false);
  const add = async () => { setE(""); try { await api.post("/admin/gallery", { type: "one", image_path: await upload(file!), caption: cap || null, is_published: true }); setCap(""); setFile(null); setOpen(false); load(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><button className="btn" onClick={() => { setE(""); setOpen(true); }}><I n="plus" />إضافة صورة</button>
    {open ? <BottomSheet label="إضافة صورة للمعرض" onClose={() => setOpen(false)}><div className="bk"><Msg err={e} /><Fld id="g-c" label="وصف الصورة (اختياري)" v={cap} set={setCap} /><FilePick file={file} set={setFile} />
      <button className="btn" disabled={!file} onClick={add}><I n="plus" />إضافة الصورة</button></div></BottomSheet> : null}
    {d.map((g) => <article className="card" key={g.id} style={{ display: "flex", gap: 12, alignItems: "center" }}>{own(g.image_url || g.poster_url) ? <img className="simg" src={own(g.image_url || g.poster_url)!} width={48} height={48} alt="" /> : null}<b style={{ flex: 1 }}>{g.caption || "بدون وصف"}</b>
      <button className="btn sm ghost" aria-label="حذف" onClick={async () => { if (await ask({ title: "حذف الصورة؟", confirmText: "حذف", danger: true })) { await api.delete(`/admin/gallery/${g.id}`); load(); } }}><I n="trash" /></button></article>)}</div>);
}

interface Spec { id: number; name: string; title: string | null; bio: string | null; photo_url: string | null; is_active: boolean; hours: Record<string, { start: string; end: string }> | null; has_login?: boolean }
const DAYN = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
function Hours({ sp, done }: { sp: Spec; done: () => void }) {
  const confirmSave = useConfirmSave();
  const [h, setH] = useState<Record<string, { start: string; end: string }>>(sp.hours || {}); const [e, setE] = useState("");
  const save = async () => { if (!(await confirmSave())) return; setE(""); try { await api.put(`/admin/specialists/${sp.id}`, { hours: h }); done(); } catch (x) { setE(errorText(x)); } };
  return (<div style={{ width: "100%" }}><Msg err={e} />
    <p className="muted" style={{ fontSize: 14, margin: "4px 0" }}>العميل مش بيقدر يحجز مع المتخصص غير في الأيام والساعات اللي تحددها هنا (جوه مواعيد المركز).</p>
    {DAYN.map((n, i) => { const v = h[String(i)]; return (<div key={i} style={{ display: "flex", gap: 8, alignItems: "center", margin: "6px 0" }}>
      <label style={{ width: 84, display: "flex", gap: 6, flex: "none" }}><input type="checkbox" checked={!!v} onChange={(x) => { const c = { ...h }; if (x.target.checked) c[String(i)] = { start: "10:00", end: "18:00" }; else delete c[String(i)]; setH(c); }} />{n}</label>
      {v ? <><input type="time" className="inp" style={{ width: 112, minWidth: 0, padding: "8px 6px" }} aria-label={`من ${n}`} value={v.start} onChange={(x) => setH({ ...h, [i]: { ...v, start: x.target.value } })} /><input type="time" className="inp" style={{ width: 112, minWidth: 0, padding: "8px 6px" }} aria-label={`إلى ${n}`} value={v.end} onChange={(x) => setH({ ...h, [i]: { ...v, end: x.target.value } })} /></> : <span className="muted">إجازة</span>}</div>); })}
    <button className="btn sm" onClick={save}>حفظ المواعيد</button></div>);
}
function Account({ sp, done }: { sp: Spec; done: () => void }) {
  const confirmSave = useConfirmSave();
  const { user } = useAuth();
  const [id, setId] = useState(""); const [pw, setPw] = useState(""); const [e, setE] = useState("");
  const save = async () => { if (!(await confirmSave())) return; setE(""); try { await api.post(`/admin/specialists/${sp.id}/account`, { ...(id.includes("@") ? { email: id.trim() } : { phone: id.trim() }), password: pw }); done(); } catch (x) { setE(errorText(x)); } };
  return (<div style={{ width: "100%" }}><Msg err={e} /><p className="muted" style={{ fontSize: 14, margin: "4px 0" }}>{sp.has_login ? "له حساب دخول. اكتب بيانات جديدة لتغيير الدخول أو كلمة السر." : "حساب دخول للدكتور: يشوف الحجوزات ويضيف ويلغي زي الأدمن (من غير باقي الإعدادات)."}</p>
    <Fld id={`ac-i-${sp.id}`} label="الموبايل أو الإيميل" v={id} set={setId} maxLength={120} /><Fld id={`ac-p-${sp.id}`} label="كلمة السر (8 حروف على الأقل، حرف كبير وصغير ورقم)" v={pw} set={setPw} maxLength={128} />
    {user?.role === "admin" && !sp.has_login ? <button className="btn sec block" onClick={async () => { try { await api.post(`/admin/specialists/${sp.id}/account`, { self: true }); done(); } catch (x) { setE(errorText(x)); } }}>أنا المتخصص (أدمن المركز)</button> : null}<button className="btn block" disabled={id.trim().length < 5 || pw.length < 8} onClick={save}>{sp.has_login ? "تحديث الحساب" : "إنشاء الحساب"}</button></div>);
}
function Specialists() {
  const ask = useConfirm();
  const { d, err, load } = useLoad<Spec[]>("/admin/specialists");
  const [open, setOpen] = useState<number | null>(null); const [acc, setAcc] = useState<number | null>(null); const [adding, setAdding] = useState(false); const [f, setF] = useState({ name: "", title: "", bio: "" }); const [file, setFile] = useState<File | null>(null); const [e, setE] = useState("");
  const add = async () => { setE(""); try { await api.post("/admin/specialists", { name: f.name.trim(), title: f.title.trim() || null, bio: f.bio.trim() || null, photo_path: file ? await upload(file) : null }); setF({ name: "", title: "", bio: "" }); setFile(null); setAdding(false); load(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk">
    <p className="muted" style={{ fontSize: 14 }}>لو أضفت أكتر من متخصص العميل بيختار واحد وقت الحجز، ولكل واحد مواعيده. لو في واحد بس بيتحدد تلقائي.</p>
    <button className="btn" onClick={() => { setE(""); setAdding(true); }}><I n="plus" />إضافة متخصص</button>
    {adding ? <BottomSheet label="إضافة متخصص" onClose={() => setAdding(false)}><div className="bk"><Msg err={e} />
    <Fld id="sp-n" label="الاسم" v={f.name} set={(v) => setF({ ...f, name: v })} maxLength={120} /><Fld id="sp-t" label="التخصص (اختياري)" v={f.title} set={(v) => setF({ ...f, title: v })} maxLength={120} />
    <Fld id="sp-b" label="نبذة (اختياري)" v={f.bio} set={(v) => setF({ ...f, bio: v })} maxLength={600} />
    <FilePick file={file} set={setFile} label="صورة المتخصص (اختياري)" />
    <button className="btn" disabled={f.name.trim().length < 2} onClick={add}><I n="plus" />إضافة</button></div></BottomSheet> : null}
    {d.map((s) => <article className="card spc" key={s.id} style={{ opacity: s.is_active ? 1 : 0.6 }}>
      <div className="spc-head">
        {own(s.photo_url) ? <img className="simg" src={own(s.photo_url)!} width={48} height={48} alt="" /> : <span className="avatar">{s.name.slice(0, 1)}</span>}
        <span className="spc-name"><b>{s.name}</b>{s.title ? <><br /><small className="muted">{s.title}</small></> : null}{!s.is_active ? <><br /><small className="muted">موقوف</small></> : null}{!s.hours ? <><br /><small style={{ color: "var(--danger,#b3261e)" }}>مفيش مواعيد: مش بيظهر للعملاء</small></> : null}</span>
        <button className="btn sm ghost ic" aria-label="حذف المتخصص" onClick={async () => { if (await ask({ title: `حذف ${s.name}؟`, body: "مش هيقدر يستقبل حجوزات جديدة. حجوزاته القديمة بتفضل في السجل.", confirmText: "حذف", danger: true })) { try { await api.delete(`/admin/specialists/${s.id}`); load(); } catch (x) { setE(errorText(x)); } } }}><I n="trash" /></button>
      </div>
      <div className="act-row">
        <button className="btn sm sec" onClick={async () => { try { await api.put(`/admin/specialists/${s.id}`, { is_active: !s.is_active }); load(); } catch (x) { setE(errorText(x)); } }}>{s.is_active ? "إيقاف" : "تفعيل"}</button>
        <button className="btn sm sec" onClick={() => setOpen(open === s.id ? null : s.id)}><I n="clock" />المواعيد</button>
        <button className="btn sm sec" onClick={() => setAcc(acc === s.id ? null : s.id)}><I n="key" />{s.has_login ? "الدخول ✓" : "حساب دخول"}</button>
      </div>
      {acc === s.id ? <Account sp={s} done={() => { setAcc(null); load(); }} /> : null}{open === s.id ? <Hours sp={s} done={() => { setOpen(null); load(); }} /> : null}</article>)}</div>);
}

interface PaySet { pay_at_center: boolean; card_enabled: boolean; wallet_enabled: boolean; instapay_enabled: boolean; mode: string; payout_note: string | null; refund_fee_percent: number; simulated?: boolean; merchant_id_saved: boolean; api_key_saved: boolean; secret_key_saved: boolean; online_ready: boolean; deposit_mode: string; keys_verified: boolean; deposit_enabled: boolean; deposit_amount: number | null; deposit_active: boolean }
function Payments() {
  const confirmSave = useConfirmSave();
  const { d, err, load } = useLoad<PaySet>("/admin/payments");
  const [f, setF] = useState<PaySet | null>(null); const [k, setK] = useState({ merchant_id: "", api_key: "", secret_key: "" });
  const [ok, setOk] = useState(""); const [e2, setE2] = useState("");
  useEffect(() => { if (d) setF(d); }, [d]);
  const [vmsg, setVmsg] = useState<{ ok: boolean; t: string } | null>(null); const [editKeys, setEditKeys] = useState(false);
  const confirmKeys = useConfirmSave();
  if (!f) return <Msg err={err} />;
  const connected = !!f.keys_verified;
  const tog = (key: keyof PaySet, label: string, hint?: string) => (
    <button type="button" className="sw ok" role="switch" aria-checked={!!f[key]} disabled={key === "deposit_enabled" && !f.deposit_enabled && !f.keys_verified} onClick={() => setF({ ...f, [key]: !f[key] })}><span><b>{label}</b>{hint ? <><br /><span className="muted" style={{ fontSize: 14 }}>{hint}</span></> : null}</span><span className="knob" /></button>);
  const save = async () => { if (!(await confirmSave())) return;
    setOk(""); setE2("");
    try { await api.put("/admin/payments", { pay_at_center: f.pay_at_center, card_enabled: f.card_enabled, wallet_enabled: f.wallet_enabled, instapay_enabled: f.instapay_enabled, mode: f.mode, payout_note: f.payout_note || null, refund_fee_percent: Number(f.refund_fee_percent) || 0, deposit_enabled: !!f.deposit_enabled, deposit_mode: f.deposit_mode, deposit_amount: f.deposit_enabled && f.deposit_mode === "fixed" ? Number(f.deposit_amount) || null : f.deposit_amount, ...k }); setK({ merchant_id: "", api_key: "", secret_key: "" }); setOk("تم حفظ إعدادات الدفع."); load(); }
    catch (x) { setE2(errorText(x)); }
  };
  const verify = async () => {
    if (!(await confirmKeys())) return;
    setOk(""); setE2(""); setVmsg(null);
    try {
      await api.put("/admin/payments", { ...(k.merchant_id ? { merchant_id: k.merchant_id } : {}), ...(k.api_key ? { api_key: k.api_key } : {}), ...(k.secret_key ? { secret_key: k.secret_key } : {}), mode: f.mode });
      setK({ merchant_id: "", api_key: "", secret_key: "" });
      const r = await api.post("/admin/payments/verify-keys");
      setVmsg({ ok: r.data.ok, t: r.data.message }); load();
    } catch (x) { setE2(errorText(x)); }
  };
  return (
    <div className="card"><h2 style={{ marginTop: 0 }}>طرق الدفع</h2>
      <Msg ok={ok} err={e2} />
      {tog("pay_at_center", "الدفع في المركز", "العميل يدفع وقت الجلسة.")}
      {tog("card_enabled", "كروت (فيزا / ماستركارد)")}
      {tog("wallet_enabled", "محافظ الموبايل (فودافون كاش وغيرها)")}
      {tog("instapay_enabled", "إنستا باي")}
      <h3>عربون جدية الحجز</h3>
      {tog("deposit_enabled", "العميل لازم يدفع عربون على فودافون كاش", "الحجز مش بيتأكد غير بعد دفع العربون أونلاين، وباقي المبلغ في المركز. محتاج محافظ الموبايل ومفاتيح كاشير بعد ما تضغط (تحقق من المفاتيح) وتنجح.")}
      {!connected && !f.deposit_enabled ? <p className="notice warn" style={{ fontSize: 14 }}><I n="lock" /><span>مينفعش تفعّل العربون الإجباري قبل ما تربط حساب كاشير الخاص بمركزك وتتأكد من المفاتيح (القسم اللي تحت). العربون بيتدفع على حسابك إنت.</span></p> : null}
      {f.deposit_enabled ? <div className="fld"><span className="flbl">طريقة تحديد العربون</span><div className="seg" role="radiogroup">{[["fixed", "مبلغ ثابت لكل الحجوزات"], ["per_service", "مبلغ لكل خدمة"]].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.deposit_mode === v} onClick={() => setF({ ...f, deposit_mode: v })}>{l}</button>)}</div></div> : null}
      {f.deposit_enabled && f.deposit_mode === "per_service" ? <p className="muted" style={{ fontSize: 14 }}>حدد العربون في صفحة تعديل كل خدمة. الخدمة اللي ملهاش عربون بتتحجز عادي.</p> : null}
      {f.deposit_enabled && f.deposit_mode === "fixed" ? <Fld id="k-dep" label="مبلغ العربون (ج.م)" v={f.deposit_amount ? String(f.deposit_amount) : ""} set={(v) => setF({ ...f, deposit_amount: Number(v.replace(/[^\d]/g, "")) || null })} inputMode="numeric" dir="ltr" /> : null}
      <h3>حساب بوابة الدفع (كاشير)</h3>
      <div className={"notice " + (connected && !f.simulated ? "ok" : "warn")} role="status"><I n={connected && !f.simulated ? "circle-check" : "triangle-exclamation"} /><span><b>{f.simulated ? (connected ? "وضع محاكاة (تجريبي)" : "الدفع غير متصل (وضع محاكاة)") : connected ? "الدفع متصل" : "الدفع غير متصل"}</b><br />{f.simulated ? "ده وضع تجربة: النظام بيتأكد بس إن الخانات مكتوبة. مفيش اتصال بكاشير ولا تأكيد إن الحساب حقيقي، والتحويلات مش شغالة ولا فلوس بتتحرك. الربط الحقيقي بيتم لما نشغّل كاشير الحقيقي." : connected ? "حساب كاشير بتاع مركزك متأكد منه. العربون والدفع الأونلاين بيروحوا مباشرة على حسابك." : f.merchant_id_saved || f.api_key_saved || f.secret_key_saved ? "المفاتيح محفوظة لكن لسه ما اتأكدش منها. اضغط (تعديل) ثم (تحقق من المفاتيح)." : "لسه ما ربطتش حساب كاشير. لازم تربطه قبل تفعيل العربون أو الدفع الأونلاين."}</span></div>
      <div className="sumline"><span>Merchant ID</span><b>{f.merchant_id_saved ? "محفوظ" : "لسه مش مدخل"}</b></div>
      <div className="sumline"><span>Payment API Key</span><b>{f.api_key_saved ? "محفوظ (مخفي)" : "لسه مش مدخل"}</b></div>
      <div className="sumline"><span>Secret Key</span><b>{f.secret_key_saved ? "محفوظ (مخفي)" : "لسه مش مدخل"}</b></div>
      <div className="sumline"><span>الوضع</span><b>{f.mode === "live" ? "حقيقي" : "تجريبي"}</b></div>
      <p className="muted" style={{ fontSize: 14 }}>الفلوس بتروح مباشرة على حسابك في كاشير (مش حساب المنصة)، والتحويل لبنكك أو كارتك بتظبطه من لوحة كاشير. المفاتيح بتتخزن مشفّرة ومش بتظهر تاني لحد.</p>
      {!editKeys ? <button type="button" className="btn sec" onClick={() => setEditKeys(true)}><I n="pen" /> {f.merchant_id_saved ? "تعديل بيانات كاشير" : "إضافة بيانات كاشير"}</button> : <div className="card" style={{ marginTop: 10 }}>
        <p className="muted" style={{ fontSize: 14 }}>اكتب القيمة الجديدة بس. اللي تسيبه فاضي هيفضل زي ما هو.</p>
        <Fld id="k-m" label="Merchant ID" v={k.merchant_id} set={(v) => setK({ ...k, merchant_id: v })} dir="ltr" autoComplete="off" />
        <Fld id="k-a" label="Payment API Key" v={k.api_key} set={(v) => setK({ ...k, api_key: v })} type="password" dir="ltr" autoComplete="new-password" />
        <Fld id="k-s" label="Secret Key" v={k.secret_key} set={(v) => setK({ ...k, secret_key: v })} type="password" dir="ltr" autoComplete="new-password" />
        <div className="fld"><span className="flbl">وضع كاشير</span><div className="seg" role="radiogroup">{[["test", "تجريبي"], ["live", "حقيقي"]].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.mode === v} onClick={() => setF({ ...f, mode: v })}>{l}</button>)}</div></div>
        <div style={{ display: "grid", gap: 8 }}><button type="button" className="btn block" onClick={verify}><I n="check" /> حفظ وتحقق من المفاتيح</button><button type="button" className="btn ghost block" onClick={() => { setEditKeys(false); setK({ merchant_id: "", api_key: "", secret_key: "" }); }}>إغلاق</button></div></div>}
      {vmsg ? <p className={vmsg.ok ? "notice ok" : "notice err"} style={{ fontSize: 14 }} role="status">{vmsg.t}</p> : null}
      <Fld id="k-r" label="خصم الاسترداد لو الحجز المدفوع اتلغى (%)" v={String(f.refund_fee_percent)} set={(v) => setF({ ...f, refund_fee_percent: Math.min(100, Math.max(0, Number(v.replace(/\D/g, "")) || 0)) })} inputMode="numeric" dir="ltr" />
      <Fld id="k-n" label="ملاحظة عن مكان استلام الفلوس (للعرض فقط)" v={f.payout_note || ""} set={(v) => setF({ ...f, payout_note: v })} maxLength={500} />
      <p className="muted" style={{ fontSize: 14 }}>رابط الإشعارات (Webhook) اللي تحطه في لوحة كاشير: <b dir="ltr">{location.origin}/v2/api/payments/kashier/webhook</b></p>
      <button className="btn" onClick={save}><I n="check" /> حفظ</button></div>
  );
}

const PERMS: [string, string][] = [["services", "الخدمات"], ["works", "الأعمال"], ["gallery", "المعرض"], ["settings", "بيانات المركز"], ["users", "المستخدمين"]];
function Staff() {
  const { d, err, load } = useLoad<{ id: number; name: string; email: string | null; phone: string | null; perms: string[] }[]>("/admin/staff");
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "" }); const [perms, setPerms] = useState<string[]>([]); const [e, setE] = useState(""); const [m, setM] = useState("");
  const add = async () => { setE(""); setM(""); try { await api.post("/admin/staff", { name: f.name, email: f.email || null, phone: f.phone || null, password: f.password, perms }); setF({ name: "", email: "", phone: "", password: "" }); setPerms([]); setM("تمت إضافة العضو."); load(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><div className="card"><Msg ok={m} err={e} /><Fld id="t-n" label="الاسم" v={f.name} set={(v) => setF({ ...f, name: v })} /><Fld id="t-e" label="الإيميل" v={f.email} set={(v) => setF({ ...f, email: v })} dir="ltr" /><Fld id="t-p" label="الموبايل" v={f.phone} set={(v) => setF({ ...f, phone: v })} dir="ltr" />
    <Fld id="t-w" label="الباسورد (8+ حروف كبيرة وصغيرة وأرقام)" v={f.password} set={(v) => setF({ ...f, password: v })} dir="ltr" type="password" />
    <div className="fld"><span className="flbl">الصلاحيات</span><div className="chips">{PERMS.map(([k, l]) => <button key={k} type="button" className="cb" aria-pressed={perms.includes(k)} onClick={() => setPerms(perms.includes(k) ? perms.filter((x) => x !== k) : [...perms, k])}>{l}</button>)}</div></div>
    <button className="btn" disabled={!perms.length} onClick={add}><I n="user-plus" />إضافة عضو</button></div>
    {d.map((s) => <article className="card" key={s.id}><b>{s.name}</b><div className="muted" style={{ fontSize: 14 }} dir="ltr">{s.email || s.phone}</div><div className="chips" style={{ marginTop: 6 }}>{s.perms.map((p) => <span className="tag mute" key={p}>{PERMS.find((x) => x[0] === p)?.[1] || p}</span>)}</div></article>)}</div>);
}

function Consults() {
  const { d, err, load } = useLoad<{ id: number; name: string; phone: string | null; message: string | null; type: string; doctor_reply: string | null }[]>("/consultations");
  const [r, setR] = useState<Record<number, string>>({});
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk">{!d.length ? <div className="state"><span className="ic"><I n="comments" /></span><h3>مفيش استشارات</h3></div> : d.map((c) => <article className="card" key={c.id}><b>{c.name}</b> <span className="tag mute">{c.type}</span><p>{c.message}</p>
    {c.doctor_reply ? <div className="notice ok">{c.doctor_reply}</div> : <><textarea className="inp" placeholder="الرد" value={r[c.id] || ""} onChange={(x) => setR({ ...r, [c.id]: x.target.value })} /><button className="btn sm" disabled={!r[c.id]} onClick={async () => { await api.put(`/consultations/${c.id}`, { doctor_reply: r[c.id] }); load(); }}>إرسال الرد</button></>}</article>)}</div>);
}

const withSec = (k: string, V: () => ReactNode) => function WithSec() { const { user } = useAuth(); return <>{user && can(user, "settings") ? <div className="bk" style={{ marginBottom: 12 }}><HomeSection k={k} bar /></div> : null}<V /></>; };
const homeOnly = (k: string) => function HomeOnly() { return <HomeSection k={k} />; };
const VIEW: Record<string, () => ReactNode> = { bookings: Bookings, services: withSec("services", Services), schedule: Schedule, center: withSec("about", CenterForm), works: Works, testimonials: withSec("reviews", Testimonials), "h-hero": homeOnly("hero"), "h-stats": homeOnly("stats"), "h-why": homeOnly("why"), "h-how": homeOnly("how"), "h-faq": homeOnly("faq"), "h-cta": homeOnly("cta"), gallery: withSec("gallery", Gallery), specialists: withSec("team", Specialists), payments: Payments, staff: Staff, consults: Consults };

const GROUPS: [string, string[]][] = [
  ["العمليات", ["bookings", "schedule", "consults", "payments"]],
  ["المحتوى", ["h-hero", "h-stats", "services", "specialists", "h-why", "h-how", "works", "gallery", "testimonials", "h-faq", "h-cta"]],
  ["الإعدادات", ["center", "staff"]],
];
const DESC: Record<string, string> = {
  bookings: "تابع الحجوزات، أكدها، وراجع حالة الدفع.",
  services: "أضف الخدمات وعدّل الأسعار والتفاصيل.",
  schedule: "اضبط المواعيد المتاحة وأيام العمل.",
  center: "حدّث بيانات المركز ومعلومات التواصل.",
  works: "اعرض نماذج من سابقة الأعمال.",
  gallery: "أضف صور وفيديوهات لمعرض المركز.",
  "h-hero": "عدّل العنوان والنص الأول في الصفحة الرئيسية.", "h-stats": "عدّل أرقام ونصوص الكروت الأربعة تحت أول الصفحة.", "h-why": "عدّل نص ونقاط قسم \"ليه تختارنا؟\" أو أخفِه.", "h-how": "عدّل خطوات الحجز في الصفحة الرئيسية أو أخفِها.", "h-faq": "عدّل الأسئلة الشائعة أو أخفِها.", "h-cta": "عدّل نص الدعوة للحجز في آخر الصفحة الرئيسية.",
  testimonials: "أضف وعدّل آراء العملاء اللي بتظهر في الصفحة الرئيسية.",
  specialists: "أدر ملفات المتخصصين وصورهم.",
  payments: "راجع عمليات الدفع والاسترداد.",
  staff: "أضف أعضاء الفريق وحدد صلاحياتهم.",
  consults: "اقرأ استشارات العملاء ورد عليها.",
};

export default function Admin() {
  const { user, ready, logout } = useAuth();
  const { center, link } = useCenter();
  const nav = useNavigate();
  const { tab } = useParams();
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    document.documentElement.classList.add("adx-mode");
    return () => { document.documentElement.classList.remove("adx-mode", "adx-lock"); };
  }, []);
  useEffect(() => { document.documentElement.classList.toggle("adx-lock", open); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!ready) return null;
  if (!user || !(user.role === "admin" || user.role === "staff" || user.role === "specialist")) return <Navigate to={link("/login")} replace />;
  const mine = TABS.filter((t) => can(user, t[3]));
  const cur = mine.find((t) => t[0] === tab) || mine[0];
  const View = VIEW[cur[0]];
  const groups = GROUPS.map(([label, keys]) => [label, keys.map((k) => mine.find((t) => t[0] === k)).filter(Boolean) as typeof mine] as const).filter((g) => g[1].length);

  return (
    <div className="adx">
      <a className="skip" href="#adx-main">تخطّي للقائمة الجانبية</a>
      <div className={"adx-scrim" + (open ? " on" : "")} onClick={() => setOpen(false)} />
      <aside id="adx-side" className={"adx-side" + (open ? " open" : "")} aria-label="تنقل لوحة الإدارة">
        <div className="adx-brand">
          <Link className="adx-logo" to={link("/")} onClick={() => setOpen(false)}><Logo size={40} /><span><b>{center?.name || "المركز"}</b><small>لوحة الإدارة</small></span></Link>
          <button className="adx-x" aria-label="إغلاق القائمة" onClick={() => setOpen(false)}><I n="xmark" /></button>
        </div>
        <nav className="adx-nav">
          {groups.map(([label, items]) => <div className="adx-grp" key={label}><small>{label}</small>{items.map((t) => <Link key={t[0]} to={link(`/admin/${t[0]}`)} className={"adx-link" + (cur[0] === t[0] ? " on" : "")} aria-current={cur[0] === t[0] ? "page" : undefined} onClick={() => setOpen(false)}><I n={t[2]} /><span>{t[1]}</span></Link>)}</div>)}
        </nav>
        <div className="adx-side-foot">
          <PushToggle />
          <Link className="adx-link" to={link("/")} onClick={() => setOpen(false)}><I n="arrow-up-right-from-square" /><span>زيارة الموقع</span></Link>
          <button className="adx-link adx-logout" onClick={async () => { await logout(); nav(link("/")); }}><I n="right-from-bracket" /><span>تسجيل الخروج</span></button>
        </div>
      </aside>

      <div className="adx-shell">
        <header className="adx-top">
          <button className="adx-menu" aria-label="فتح القائمة" aria-expanded={open} aria-controls="adx-side" onClick={() => setOpen(true)}><I n="bars" /></button>
          <div className="adx-top-title">
            <small>لوحة الإدارة</small>
            <h1>{cur[1]}</h1>
            <p>{DESC[cur[0]] || ""}</p>
          </div>
          <div className="adx-top-actions">
            <Link className="mode-btn" to={link("/")} aria-label="واجهة العميل" title="واجهة العميل"><I n="eye" /></Link>
            <AccountMenu />
          </div>
        </header>
        <main id="adx-main" className="adx-main"><View /></main>
      </div>
    </div>
  );
}
