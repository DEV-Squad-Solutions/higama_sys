import { waLink } from "../lib/wa";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, errorText, guestToken } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useCenter } from "../lib/center";
import { I, money, clean } from "../lib/ui";
import { fmtDate, fmtTime } from "./Booking";
import { Instructions } from "../lib/instructions";
import { useConfirm } from "../lib/confirm";
import { useToast } from "../lib/toast";
import { PayProof } from "../lib/payProof";

interface B { id: number; booking_ref: string; appointment_date: string; appointment_start: string; status: string; proof_uploaded_at?: string | null; payment_amount?: number | string | null; therapy_session: { name_ar: string; name: string; price: number } | null; specialist?: { name: string } | null; feedback: { rating: number; comment: string | null } | null }
const TAG: Record<string, [string, string, string]> = { pending: ["warn", "hourglass-half", "قيد المراجعة"], confirmed: ["ok", "circle-check", "مؤكد"], completed: ["mute", "flag-checkered", "مكتملة"], cancelled: ["danger", "ban", "ملغي"] };
const today = () => new Date().toISOString().slice(0, 10);

export function Done() {
  const { state } = useLocation() as { state?: { b: { id: number; booking_ref: string; appointment_date: string; appointment_start: string; guest_email?: string}; s: { name_ar: string } } };
  const { link, center } = useCenter();
  const { user } = useAuth();
  const staff = !!user && ["admin", "super_admin", "specialist"].includes(user.role);   // staff book on behalf of a client: the client pays and uploads from their own phone
  if (!state) return <div className="narrow"><div className="state"><span className="ic"><I n="calendar-plus" /></span><h3>مفيش حجز جديد</h3><Link className="btn" to={link("/book")}>احجز الآن</Link></div></div>;
  const { b, s } = state;
  return (
    <div className="narrow" style={{ textAlign: "center", paddingTop: 20 }}><div className="okmark"><I n="check" /></div><><h1 style={{ fontSize: 34 }}>تم الحجز بنجاح</h1><p className="muted">المركز بيأكد موعدك بعد ما يراجع صورة التحويل.</p></>
      {staff ? <p className="notice" role="note" data-testid="staff-booked" style={{ margin: "14px 0" }}>الحجز اتسجل باسم العميل. العميل هو اللي يحوّل فودافون كاش ويرفع الصورة من حسابه أو من لينك حجزه.</p> : <PayProof bookingId={b.id} price={Number((s as { price?: number }).price || 0)} uploadedAt={(b as { proof_uploaded_at?: string | null }).proof_uploaded_at} status="pending" />}
      <div style={{ margin: "16px 0" }}><span className="muted" style={{ display: "block", fontSize: 14 }}>رقم الحجز</span><span className="ref">{b.booking_ref}</span></div>
      <div className="card" style={{ textAlign: "start" }}><div className="sumline"><span>الخدمة</span><b>{clean(s.name_ar)}</b></div><div className="sumline"><span>التاريخ</span><b>{fmtDate(b.appointment_date.slice(0, 10))}</b></div><div className="sumline"><span>الوقت</span><b>{fmtTime(b.appointment_start.slice(0, 5))}</b></div></div>
      <div className="stack" style={{ marginTop: 22, display: "grid", gap: 10 }}><Link className="btn block" to={link("/bookings")}><I n="clipboard-list" />حجوزاتي</Link>
        {center?.whatsapp ? <a className="btn sec" href={waLink(center.whatsapp) || undefined} target="_blank" rel="noopener"><I n="whatsapp" brand />تواصل واتساب</a> : null}</div>
      <div style={{ textAlign: "start", marginTop: 22 }}><Instructions service={s.name_ar} title="تعليمات قبل جلستك" /></div></div>
  );
}

export function Bookings() {
  const ask = useConfirm();
  const toast = useToast();
  const { user, ready } = useAuth();
  const { link } = useCenter();
  const nav = useNavigate();
  const [list, setList] = useState<B[] | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("up");
  const [rate, setRate] = useState<B | null>(null);
  const gt = guestToken();
  const load = useCallback(() => {
    if (!ready) return;
    setErr("");
    const req = user ? api.get<B[]>("/my-bookings") : gt ? api.get<B[]>("/guest/bookings", { headers: { "X-Guest-Token": gt } }) : null;
    if (!req) { setList([]); return; }
    req.then((r) => setList(r.data)).catch((e) => setErr(errorText(e)));
  }, [user, ready, gt]);
  useEffect(load, [load]);
  const cancel = async (b: B) => {
    if (!(await ask({ title: "إلغاء الحجز؟", body: "الحجز هيتلغي ومش هتقدر ترجعه من هنا. لو عايز تحجز تاني ممكن تعملها في أي وقت.", confirmText: "إلغاء الحجز", danger: true }))) return;
    try { await (user ? api.delete(`/bookings/${b.id}`) : api.delete(`/guest/bookings/${b.id}`, { headers: { "X-Guest-Token": gt! } })); toast("ok", "اتلغى الحجز."); load(); } catch (e) { toast("err", errorText(e)); }
  };
  const shown = (list || []).filter((b) => tab === "up" ? ["pending", "confirmed"].includes(b.status) : tab === "past" ? b.status === "completed" : b.status === "cancelled");
  shown.sort((a, b) => (a.appointment_date + a.appointment_start).localeCompare(b.appointment_date + b.appointment_start) * (tab === "up" ? 1 : -1));
  return (
    <div className="narrow"><div className="page-h"><h1>حجوزاتي</h1></div>
      {!user && gt ? <p className="muted" style={{ fontSize: 14 }}>بتشوف الحجوزات اللي عملتها من المتصفح ده. <Link to={link("/login")}>سجّل دخول</Link> عشان تلاقيها في أي جهاز.</p> : null}
      <div className="tabs" role="tablist">{[["up", "القادمة"], ["past", "السابقة"], ["canc", "الملغاة"]].map(([v, l]) => <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)}>{l}</button>)}</div>
      {err ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{err}</span><button className="btn sm ghost" type="button" onClick={load}><I n="rotate-right" />جرّب تاني</button></div> : null}
      {!list ? <div className="card sk" style={{ height: 140 }} /> : !shown.length
        ? <div className="state"><span className="ic"><I n="calendar-plus" /></span><h3>{tab === "up" ? "مفيش حجوزات قادمة" : "مفيش حاجة هنا"}</h3><p className="muted">{tab === "up" ? "احجز جلستك الأولى في أقل من دقيقة." : "الحجوزات هتظهر هنا."}</p>{tab === "up" ? <Link className="btn" to={link("/book")}>احجز الآن</Link> : null}</div>
        : <div className="bk">{shown.map((b) => { const t = TAG[b.status] || TAG.pending; const act = ["pending", "confirmed"].includes(b.status); const past = b.appointment_date.slice(0, 10) < today();
          return (<article className="card bk tap" key={b.id} role="link" tabIndex={0} aria-label="تفاصيل الحجز" onClick={() => nav(link(`/bookings/${b.id}`))} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) nav(link(`/bookings/${b.id}`)); }}><div className="h"><h3>{clean(b.therapy_session?.name_ar || b.therapy_session?.name)}</h3><span className={`tag ${t[0]}`}><I n={t[1]} /> {t[2]}</span></div>
            <div className="meta"><span><I n="calendar-days" />{fmtDate(b.appointment_date.slice(0, 10))}</span><span><I n="clock" /><bdi>{fmtTime(b.appointment_start.slice(0, 5))}</bdi></span>{b.specialist ? <span><I n="user-doctor" />{b.specialist.name}</span> : null}<span dir="ltr"><I n="tag" />{b.booking_ref}</span>{b.therapy_session ? <span>{money(b.therapy_session.price)}</span> : null}</div>
            {b.feedback ? <div className="notice fbview" style={{ padding: "10px 14px" }}><span className="stars">{"★".repeat(b.feedback.rating)}{"☆".repeat(5 - b.feedback.rating)}</span>{b.feedback.comment ? <span>{b.feedback.comment}</span> : null}</div> : null}
            {b.status === "pending" ? <p className="muted" style={{ margin: "8px 0 0", fontSize: 14 }} data-testid="proof-state"><I n={b.proof_uploaded_at ? "circle-check" : "camera"} /> {b.proof_uploaded_at ? "صورة التحويل وصلت، المركز بيراجعها." : "لسه محتاج ترفع صورة تحويل فودافون كاش (افتح الحجز)."}</p> : null}
            <div className="act">{act && !past ? <button className="btn sm ghost" onClick={(e) => { e.stopPropagation(); cancel(b); }}><I n="xmark" />إلغاء</button> : null}
              {b.status === "completed" ? <button className="btn sm sec" onClick={(e) => { e.stopPropagation(); setRate(b); }}><I n="star" />{b.feedback ? "تعديل تقييمك" : "قيّم الجلسة"}</button> : null}</div></article>); })}</div>}
      <MyConsults />
      <Instructions title="تعليمات الجلسة" />
      {rate ? <Rate b={rate} guest={!user} gt={gt} onClose={() => setRate(null)} onSaved={() => { setRate(null); load(); }} /> : null}
    </div>
  );
}

interface K { id: number; type: string; message: string | null; doctor_reply: string | null; status: string; created_at: string }
const KIND: Record<string, string> = { voice: "مكالمة صوتية", chat: "محادثة", video: "مكالمة فيديو" };

/** The client's own consultation requests and the doctor's reply. Hidden when the centre switched the section off. */
function MyConsults() {
  const { user } = useAuth();
  const { center } = useCenter();
  const [rows, setRows] = useState<K[] | null>(null);
  const [off, setOff] = useState(false);
  const hidden: string[] = (((center?.content as Record<string, unknown> | null)?.home as { hidden?: string[] } | undefined)?.hidden) || [];
  const on = !hidden.includes("consults");
  useEffect(() => {
    if (!user || !on) { setRows(null); return; }
    let live = true;
    api.get<K[]>("/consultations/my").then((r) => { if (live) setRows(r.data); }).catch(() => { if (live) { setRows([]); setOff(true); } });
    return () => { live = false; };
  }, [user, on]);
  if (!user || !on || off || !rows || !rows.length) return null;
  return (
    <div className="card" style={{ marginTop: 14 }}>
      <h3 style={{ marginBottom: 8 }}>استشاراتي</h3>
      <div className="bk">{rows.map((c) => <article key={c.id} style={{ borderTop: "1px solid var(--line)", paddingTop: 10, marginTop: 10 }}>
        <div className="h"><b>{KIND[c.type] || c.type}</b><span className={`tag ${c.doctor_reply ? "ok" : "warn"}`}>{c.doctor_reply ? "اترد عليها" : "مستنية الرد"}</span></div>
        {c.message ? <p className="muted" style={{ margin: "6px 0" }}>{c.message}</p> : null}
        {c.doctor_reply ? <div className="notice ok">{c.doctor_reply}</div> : null}
      </article>)}</div>
    </div>
  );
}

function Rate({ b, guest, gt, onClose, onSaved }: { b: B; guest: boolean; gt: string | null; onClose: () => void; onSaved: () => void }) {
  const [r, setR] = useState(b.feedback?.rating || 0); const [c, setC] = useState(b.feedback?.comment || ""); const [e, setE] = useState(""); const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!r) { setE("اختر عدد النجوم."); return; }
    setBusy(true);
    try { await api.post(guest ? `/guest/bookings/${b.id}/feedback` : `/bookings/${b.id}/feedback`, { rating: r, comment: c || null }, guest ? { headers: { "X-Guest-Token": gt! } } : undefined); onSaved(); }
    catch (x) { setE(errorText(x)); setBusy(false); }
  };
  return (
    <div className="modal-bg" role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "#0008", zIndex: 400, display: "grid", placeItems: "center", padding: 16 }} onClick={onClose}>
      <div className="card" style={{ width: "min(420px,100%)" }} onClick={(x) => x.stopPropagation()}>
        <h3>قيّم جلستك</h3><div role="radiogroup" style={{ display: "flex", gap: 6, fontSize: 34, margin: "10px 0", direction: "ltr", justifyContent: "center" }}>
          {[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={r === n} aria-label={`${n}`} onClick={() => setR(n)} style={{ color: n <= r ? "#e0a100" : "var(--line)" }}>★</button>)}</div>
        <textarea className="inp" value={c} maxLength={500} onChange={(x) => setC(x.target.value)} placeholder="تعليقك (اختياري)" />
        {e ? <div className="notice err" style={{ marginTop: 8 }}>{e}</div> : null}
        <div className="row" style={{ marginTop: 12, justifyContent: "flex-end" }}><button className="btn ghost" onClick={onClose}>إلغاء</button><button className="btn" disabled={busy} onClick={save}>حفظ</button></div></div></div>
  );
}

interface D { proof_uploaded_at?: string | null; id: number; booking_ref: string; status: string; appointment_date: string; appointment_start: string; appointment_end: string | null; notes: string | null; complaints: string[] | null; conditions: string[] | null; goals: string[] | null; pain_level: string | null; injury_location: string | null; blood_thinner: boolean; gender: string | null; guest_name: string | null; payment_amount: number | string | null; therapy_session: { name_ar: string; name: string; price: number; duration_minutes: number } | null; specialist: { name: string; title?: string | null } | null; editable: boolean; cancellable: boolean }
const COMPLAINTS = ["آلام الظهر", "آلام الرقبة", "الصداع والشقيقة", "الإرهاق وضعف المناعة", "ضعف الدورة الدموية", "مشاكل النوم", "التوتر والقلق", "مشاكل الهضم"];
const CONDITIONS = ["ضغط دم", "سكر", "أمراض قلب", "أنيميا", "لا يوجد"];

/** One booking: read-only first; تعديل opens the form for the fields a client may change; إلغاء الحجز asks first. */
export function BookingDetail() {
  const ask = useConfirm();
  const { id } = useParams();
  const { user, ready } = useAuth();
  const { link } = useCenter();
  const nav = useNavigate();
  const gt = guestToken();
  const [d, setD] = useState<D | null>(null); const [err, setErr] = useState(""); const [ok, setOk] = useState(""); const [editing, setEditing] = useState(false);
  const [f, setF] = useState({ complaints: [] as string[], conditions: [] as string[], thinner: false, pain: "", place: "", notes: "" }); const [busy, setBusy] = useState(false);
  const hdr = user ? undefined : { headers: { "X-Guest-Token": gt || "" } };
  const base = user ? `/my-bookings/${id}` : `/guest/bookings/${id}`;
  const load = useCallback(() => {
    if (!ready) return;
    setErr("");
    if (!user && !gt) { setErr("سجّل دخول أو افتح الحجز من نفس المتصفح اللي حجزت منه."); return; }
    api.get<D>(base, hdr).then((r) => setD(r.data)).catch((e) => setErr(errorText(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user, gt, base]);
  useEffect(load, [load]);
  const edit = () => { if (!d) return; setF({ complaints: d.complaints || [], conditions: d.conditions || [], thinner: !!d.blood_thinner, pain: d.pain_level || "", place: d.injury_location || "", notes: d.notes || "" }); setErr(""); setOk(""); setEditing(true); };
  const tog = (k: "complaints" | "conditions", v: string) => setF((p) => ({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] }));
  const save = async () => {
    setBusy(true); setErr("");
    try { const r = await api.put<D>(base, { complaints: f.complaints, conditions: f.conditions, blood_thinner: f.thinner, pain_level: f.pain || null, injury_location: f.place || null, notes: f.notes || null }, hdr); setD(r.data); setEditing(false); setOk("تم حفظ التعديلات."); }
    catch (x) { setErr(errorText(x)); } setBusy(false);
  };
  const cancel = async () => {
    if (!d) return;
    if (!(await ask({ title: "إلغاء الحجز؟", body: "الحجز هيتلغي ومش هتقدر ترجعه من هنا. لو عايز تحجز تاني ممكن تعملها في أي وقت.", confirmText: "إلغاء الحجز", danger: true }))) return;
    try { await (user ? api.delete(`/bookings/${d.id}`) : api.delete(`/guest/bookings/${d.id}`, hdr)); nav(link("/bookings")); } catch (x) { setErr(errorText(x)); }
  };
  const back = <Link className="btn sm ghost" to={link("/bookings")}><I n="arrow-right" />حجوزاتي</Link>;
  if (!d) return <div className="narrow"><div className="page-h">{back}</div>{err ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{err}</span></div> : <div className="card sk" style={{ height: 240 }} />}</div>;
  const t = TAG[d.status] || TAG.pending;
  const rows: [string, React.ReactNode][] = [
    ["رقم الحجز", <span className="ref" key="r" style={{ fontSize: 17 }}>{d.booking_ref}</span>],
    ["التاريخ", fmtDate(d.appointment_date.slice(0, 10))],
    ["الميعاد", <bdi key="t">{fmtTime(d.appointment_start.slice(0, 5))}{d.appointment_end ? ` - ${fmtTime(d.appointment_end.slice(0, 5))}` : ""}</bdi>],
    ...(d.specialist ? [["المتخصص", d.specialist.name] as [string, React.ReactNode]] : []),
    ["السعر", money(d.therapy_session?.price || 0)],
    ["الشكوى الرئيسية", (d.complaints || []).join("، ") || "—"], ["التاريخ المرضي", (d.conditions || []).join("، ") || "—"],
    ["علاج سيولة للدم", d.blood_thinner ? "نعم" : "لا"], ["مستوى الألم", d.pain_level || "—"], ["مكان الألم", d.injury_location || "—"], ["ملاحظات", d.notes || "—"],
  ];
  return (
    <div className="narrow"><div className="page-h">{back}</div>
      <div className="card bk"><div className="h"><h1 style={{ fontSize: 24, margin: 0 }}>{clean(d.therapy_session?.name_ar || d.therapy_session?.name)}</h1><span className={`tag ${t[0]}`}><I n={t[1]} /> {t[2]}</span></div></div>
      {err ? <div className="notice err" role="alert" style={{ marginTop: 12 }}><I n="circle-exclamation" /><span>{err}</span></div> : null}
      {ok ? <div className="notice ok" role="status" style={{ marginTop: 12 }}><I n="circle-check" /><span>{ok}</span></div> : null}
      <PayProof bookingId={d.id} price={Number(d.therapy_session?.price || 0)} amount={d.payment_amount != null ? Number(d.payment_amount) : undefined} uploadedAt={d.proof_uploaded_at} status={d.status} />
      {!editing ? <div className="card" style={{ marginTop: 12 }}>
        <dl className="prof-dl">{rows.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
        {d.editable ? <p className="muted" style={{ fontSize: 14, margin: "12px 0 0" }}>تقدر تعدّل بياناتك الصحية والملاحظات. لتغيير الموعد أو الخدمة، ألغِ الحجز واحجز من جديد.</p> : null}
        <div className="act-row" style={{ marginTop: 14 }}>
          {d.editable ? <button className="btn" onClick={edit}><I n="pen" />تعديل</button> : null}
          {d.cancellable ? <button className="btn sec danger-b" onClick={cancel}><I n="xmark" />إلغاء الحجز</button> : null}</div></div>
      : <div className="card" style={{ marginTop: 12 }}>
        <div className="fld"><span className="flbl">الشكوى الرئيسية</span><div className="chips">{COMPLAINTS.map((x) => <button key={x} type="button" className="cb" aria-pressed={f.complaints.includes(x)} onClick={() => tog("complaints", x)}>{x}</button>)}</div></div>
        <div className="fld"><span className="flbl">التاريخ المرضي</span><div className="chips">{CONDITIONS.map((x) => <button key={x} type="button" className="cb" aria-pressed={f.conditions.includes(x)} onClick={() => tog("conditions", x)}>{x}</button>)}</div></div>
        <div className="fld"><button type="button" className="sw" role="switch" aria-checked={f.thinner} onClick={() => setF({ ...f, thinner: !f.thinner })}><span><b>باخد علاج سيولة للدم</b></span></button></div>
        <div className="fld"><span className="flbl">مستوى الألم</span><div className="seg" role="radiogroup">{["خفيف", "متوسط", "شديد"].map((v) => <button key={v} type="button" role="radio" aria-checked={f.pain === v} onClick={() => setF({ ...f, pain: v })}>{v}</button>)}</div></div>
        <div className="fld"><label htmlFor="bd-pl">مكان الألم</label><input id="bd-pl" className="inp" maxLength={255} value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder="مثال: أسفل الظهر" /></div>
        <div className="fld"><label htmlFor="bd-nt">ملاحظات</label><textarea id="bd-nt" className="inp" value={f.notes} maxLength={500} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="أي معلومة تحب نعرفها..." /></div>
        <div className="act-row"><button className="btn" disabled={busy} onClick={save}><I n="check" />حفظ</button><button className="btn sec" disabled={busy} onClick={() => { setEditing(false); setErr(""); }}>إلغاء</button></div></div>}
    </div>
  );
}
