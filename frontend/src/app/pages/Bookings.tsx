import { waLink } from "../lib/wa";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, errorText, guestToken } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useCenter } from "../lib/center";
import { I, money, clean } from "../lib/ui";
import { fmtDate, fmtTime } from "./Booking";
import { Instructions } from "../lib/instructions";
import { useConfirm } from "../lib/confirm";
import { useToast } from "../lib/toast";
import { ConfirmBookingNotice } from "../lib/bookingConfirm";
import { PayProof } from "../lib/payProof";

interface B { id: number; booking_ref: string; appointment_date: string; appointment_start: string; status: string; awaiting_email?: boolean; confirm_expires_at?: string | null; therapy_session: { name_ar: string; name: string; price: number } | null; specialist?: { name: string } | null; feedback: { rating: number; comment: string | null } | null }
const TAG: Record<string, [string, string, string]> = { pending: ["warn", "hourglass-half", "قيد المراجعة"], await: ["warn", "envelope", "بانتظار التأكيد"], confirmed: ["ok", "circle-check", "مؤكد"], completed: ["mute", "flag-checkered", "مكتملة"], cancelled: ["danger", "ban", "ملغي"] };
const today = () => new Date().toISOString().slice(0, 10);

export function Done() {
  const { state } = useLocation() as { state?: { b: { id: number; booking_ref: string; appointment_date: string; appointment_start: string; awaiting_email?: boolean; confirm_email_failed?: boolean; guest_email?: string; confirm_expires_at?: string | null }; s: { name_ar: string } } };
  const { link, center } = useCenter();
  const { user } = useAuth();
  const gt = guestToken();
  if (!state) return <div className="narrow"><div className="state"><span className="ic"><I n="calendar-plus" /></span><h3>مفيش حجز جديد</h3><Link className="btn" to={link("/book")}>احجز الآن</Link></div></div>;
  const { b, s } = state;
  return (
    <div className="narrow" style={{ textAlign: "center", paddingTop: 20 }}><div className="okmark"><I n="check" /></div>{b.awaiting_email ? <><h1 style={{ fontSize: 30 }}>باقي خطوة: أكّد حجزك</h1><div style={{ textAlign: "start", margin: "14px 0" }}><ConfirmBookingNotice base={user ? `/my-bookings/${b.id}` : `/guest/bookings/${b.id}`} gt={user ? null : gt} expires={b.confirm_expires_at} /><p className="muted" style={{ fontSize: 13, margin: "8px 2px 0" }}>لو ما لقيت الإيميل شوف الـ Spam، أو اضغط «إعادة إرسال الإيميل».</p></div></> : <><h1 style={{ fontSize: 34 }}>تم الحجز بنجاح</h1><p className="muted">هيتواصل معاك فريقنا لتأكيد الموعد.</p></>}
      <PayProof bookingId={b.id} price={Number((s as { price?: number }).price || 0)} uploadedAt={(b as { proof_uploaded_at?: string | null }).proof_uploaded_at} status="pending" />
      {b.confirm_email_failed ? <p className="notice err" role="status" data-testid="confirm-mail-failed" style={{ textAlign: "start" }}>حجزك اتسجّل، بس معرفناش نبعت إيميل التأكيد دلوقتي. المركز هيأكد معاك، وتلاقي الحجز في «حجوزاتي». احتفظ برقم الحجز.</p> : null}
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
        : <div className="bk">{shown.map((b) => { const t = b.awaiting_email ? TAG.await : TAG[b.status] || TAG.pending; const act = ["pending", "confirmed"].includes(b.status); const past = b.appointment_date.slice(0, 10) < today();
          return (<article className="card bk tap" key={b.id} role="link" tabIndex={0} aria-label="تفاصيل الحجز" onClick={() => nav(link(`/bookings/${b.id}`))} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) nav(link(`/bookings/${b.id}`)); }}><div className="h"><h3>{clean(b.therapy_session?.name_ar || b.therapy_session?.name)}</h3><span className={`tag ${t[0]}`}><I n={t[1]} /> {t[2]}</span></div>
            <div className="meta"><span><I n="calendar-days" />{fmtDate(b.appointment_date.slice(0, 10))}</span><span><I n="clock" /><bdi>{fmtTime(b.appointment_start.slice(0, 5))}</bdi></span>{b.specialist ? <span><I n="user-doctor" />{b.specialist.name}</span> : null}<span dir="ltr"><I n="tag" />{b.booking_ref}</span>{b.therapy_session ? <span>{money(b.therapy_session.price)}</span> : null}</div>
            {b.feedback ? <div className="notice fbview" style={{ padding: "10px 14px" }}><span className="stars">{"★".repeat(b.feedback.rating)}{"☆".repeat(5 - b.feedback.rating)}</span>{b.feedback.comment ? <span>{b.feedback.comment}</span> : null}</div> : null}
            {b.awaiting_email ? <div style={{ margin: "10px 0" }} onClick={(e) => e.stopPropagation()}><ConfirmBookingNotice base={user ? `/my-bookings/${b.id}` : `/guest/bookings/${b.id}`} gt={user ? null : gt} expires={b.confirm_expires_at} onDone={load} /></div> : null}
            <div className="act">{act && !past ? <button className="btn sm ghost" onClick={(e) => { e.stopPropagation(); cancel(b); }}><I n="xmark" />إلغاء</button> : null}
              {b.status === "completed" ? <button className="btn sm sec" onClick={(e) => { e.stopPropagation(); setRate(b); }}><I n="star" />{b.feedback ? "تعديل تقييمك" : "قيّم الجلسة"}</button> : null}</div></article>); })}</div>}
      <Instructions title="تعليمات الجلسة" />
      {rate ? <Rate b={rate} guest={!user} gt={gt} onClose={() => setRate(null)} onSaved={() => { setRate(null); load(); }} /> : null}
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

interface D { id: number; booking_ref: string; status: string; awaiting_email?: boolean; confirm_expires_at?: string | null; appointment_date: string; appointment_start: string; appointment_end: string | null; notes: string | null; complaints: string[] | null; conditions: string[] | null; goals: string[] | null; pain_level: string | null; injury_location: string | null; blood_thinner: boolean; gender: string | null; guest_name: string | null; payment_method: string | null; payment_status: string | null; payment_amount: number | string | null; is_deposit: boolean; therapy_session: { name_ar: string; name: string; price: number; duration_minutes: number } | null; specialist: { name: string; title?: string | null } | null; editable: boolean; cancellable: boolean }
const COMPLAINTS = ["آلام الظهر", "آلام الرقبة", "الصداع والشقيقة", "الإرهاق وضعف المناعة", "ضعف الدورة الدموية", "مشاكل النوم", "التوتر والقلق", "مشاكل الهضم"];
const CONDITIONS = ["ضغط دم", "سكر", "أمراض قلب", "أنيميا", "لا يوجد"];
const PAYST: Record<string, string> = { paid: "مدفوع", unpaid: "لم يُدفع بعد", refunded: "تم الرد", refund_pending: "الرد قيد التنفيذ", pending: "قيد الدفع", failed: "فشل الدفع" };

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
    const paid = d.payment_status === "paid";
    if (!(await ask({ title: "إلغاء الحجز؟", body: paid ? "الحجز هيتلغي. المبلغ اللي دفعته هيتم رده بعد خصم رسوم الإلغاء حسب سياسة المركز، والفريق هيتواصل معاك." : "الحجز هيتلغي ومش هتقدر ترجعه من هنا. لو عايز تحجز تاني ممكن تعملها في أي وقت.", confirmText: "إلغاء الحجز", danger: true }))) return;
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
    ["الدفع", `${d.payment_method === "online" ? "أونلاين" : "في المركز"}${d.payment_status ? ` · ${PAYST[d.payment_status] || d.payment_status}` : ""}`],
    ["الشكوى الرئيسية", (d.complaints || []).join("، ") || "—"], ["التاريخ المرضي", (d.conditions || []).join("، ") || "—"],
    ["علاج سيولة للدم", d.blood_thinner ? "نعم" : "لا"], ["مستوى الألم", d.pain_level || "—"], ["مكان الألم", d.injury_location || "—"], ["ملاحظات", d.notes || "—"],
  ];
  return (
    <div className="narrow"><div className="page-h">{back}</div>
      <div className="card bk"><div className="h"><h1 style={{ fontSize: 24, margin: 0 }}>{clean(d.therapy_session?.name_ar || d.therapy_session?.name)}</h1><span className={`tag ${t[0]}`}><I n={t[1]} /> {t[2]}</span></div></div>
      {err ? <div className="notice err" role="alert" style={{ marginTop: 12 }}><I n="circle-exclamation" /><span>{err}</span></div> : null}
      {ok ? <div className="notice ok" role="status" style={{ marginTop: 12 }}><I n="circle-check" /><span>{ok}</span></div> : null}
      {d.awaiting_email ? <div style={{ marginTop: 12 }}><ConfirmBookingNotice base={base} gt={user ? null : gt} expires={d.confirm_expires_at} onDone={load} /></div> : null}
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

export function ConfirmBooking() {
  const { link } = useCenter();
  const [q] = useSearchParams();
  const [st, setSt] = useState<"wait" | "ok" | "expired" | "bad">("wait");
  const [ref, setRef] = useState(""); const [needsPay, setNeedsPay] = useState(false);
  useEffect(() => {
    api.post("/bookings/confirm-email", { b: Number(q.get("b")), t: q.get("t") }).then((r) => { setRef(r.data.booking_ref || ""); setNeedsPay(!!r.data.needs_payment); setSt("ok"); },
      (x) => setSt(x?.response?.data?.error === "EXPIRED" ? "expired" : "bad"));
  }, [q]);
  const msg = { wait: "لحظة...", ok: needsPay ? "تم تأكيد إيميلك. الحجز هيتأكد أول ما العربون يتدفع." : "تم تأكيد حجزك. بنستناك في الموعد!", expired: "مدة التأكيد خلصت واتلغى الحجز. احجز موعد جديد.", bad: "الرابط غلط أو اتستخدم قبل كده." }[st];
  return (
    <div className="narrow" style={{ textAlign: "center", paddingTop: 20 }}>
      <div className="okmark"><I n={st === "ok" ? "check" : st === "wait" ? "hourglass-half" : "xmark"} /></div>
      <h1 style={{ fontSize: 30 }}>{st === "ok" ? (needsPay ? "الإيميل اتأكد" : "الحجز اتأكد") : st === "wait" ? "جاري التأكيد" : "ماقدرناش نأكد الحجز"}</h1><p className="muted">{msg}</p>
      {ref ? <div style={{ margin: "16px 0" }}><span className="muted" style={{ display: "block", fontSize: 14 }}>رقم الحجز</span><span className="ref">{ref}</span></div> : null}
      <div style={{ display: "grid", gap: 10, marginTop: 20 }}>{st === "expired" || st === "bad" ? <Link className="btn block" to={link("/book")}>احجز الآن</Link> : <Link className="btn block" to={link("/bookings")}>حجوزاتي</Link>}</div>
    </div>
  );
}
