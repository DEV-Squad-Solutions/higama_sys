import { waLink } from "../lib/wa";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api, errorText, guestToken } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useCenter } from "../lib/center";
import { I, money, clean } from "../lib/ui";
import { fmtDate, fmtTime } from "./Booking";
import { Instructions } from "../lib/instructions";
import { useConfirm } from "../lib/confirm";

interface B { id: number; booking_ref: string; appointment_date: string; appointment_start: string; status: string; therapy_session: { name_ar: string; name: string; price: number } | null; specialist?: { name: string } | null; feedback: { rating: number; comment: string | null } | null }
const TAG: Record<string, [string, string, string]> = { pending: ["warn", "hourglass-half", "قيد المراجعة"], confirmed: ["ok", "circle-check", "مؤكد"], completed: ["mute", "flag-checkered", "مكتملة"], cancelled: ["danger", "ban", "ملغي"] };
const today = () => new Date().toISOString().slice(0, 10);

export function Done() {
  const { state } = useLocation() as { state?: { b: { booking_ref: string; appointment_date: string; appointment_start: string }; s: { name_ar: string } } };
  const { link, center } = useCenter();
  if (!state) return <div className="narrow"><div className="state"><span className="ic"><I n="calendar-plus" /></span><h3>مفيش حجز جديد</h3><Link className="btn" to={link("/book")}>احجز الآن</Link></div></div>;
  const { b, s } = state;
  return (
    <div className="narrow" style={{ textAlign: "center", paddingTop: 20 }}><div className="okmark"><I n="check" /></div><h1 style={{ fontSize: 34 }}>تم الحجز بنجاح</h1><p className="muted">هيتواصل معاك فريقنا لتأكيد الموعد.</p>
      <div style={{ margin: "16px 0" }}><span className="muted" style={{ display: "block", fontSize: 14 }}>رقم الحجز</span><span className="ref">{b.booking_ref}</span></div>
      <div className="card" style={{ textAlign: "start" }}><div className="sumline"><span>الخدمة</span><b>{clean(s.name_ar)}</b></div><div className="sumline"><span>التاريخ</span><b>{fmtDate(b.appointment_date.slice(0, 10))}</b></div><div className="sumline"><span>الوقت</span><b>{fmtTime(b.appointment_start.slice(0, 5))}</b></div></div>
      <div className="stack" style={{ marginTop: 22, display: "grid", gap: 10 }}><Link className="btn block" to={link("/bookings")}><I n="clipboard-list" />حجوزاتي</Link>
        {center?.whatsapp ? <a className="btn sec" href={waLink(center.whatsapp) || undefined} target="_blank" rel="noopener"><I n="whatsapp" brand />تواصل واتساب</a> : null}</div>
      <div style={{ textAlign: "start", marginTop: 22 }}><Instructions service={s.name_ar} title="تعليمات قبل جلستك" /></div></div>
  );
}

export function Bookings() {
  const ask = useConfirm();
  const { user, ready } = useAuth();
  const { link } = useCenter();
  const [list, setList] = useState<B[] | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("up");
  const [rate, setRate] = useState<B | null>(null);
  const gt = guestToken();
  const load = useCallback(() => {
    if (!ready) return;
    const req = user ? api.get<B[]>("/my-bookings") : gt ? api.get<B[]>("/guest/bookings", { headers: { "X-Guest-Token": gt } }) : null;
    if (!req) { setList([]); return; }
    req.then((r) => setList(r.data)).catch((e) => setErr(errorText(e)));
  }, [user, ready, gt]);
  useEffect(load, [load]);
  const cancel = async (b: B) => {
    if (!(await ask({ title: "إلغاء الحجز؟", body: "الحجز هيتلغي ومش هتقدر ترجعه من هنا. لو عايز تحجز تاني ممكن تعملها في أي وقت.", confirmText: "إلغاء الحجز", danger: true }))) return;
    try { await (user ? api.delete(`/bookings/${b.id}`) : api.delete(`/guest/bookings/${b.id}`, { headers: { "X-Guest-Token": gt! } })); load(); } catch (e) { setErr(errorText(e)); }
  };
  const shown = (list || []).filter((b) => tab === "up" ? ["pending", "confirmed"].includes(b.status) : tab === "past" ? b.status === "completed" : b.status === "cancelled");
  shown.sort((a, b) => (a.appointment_date + a.appointment_start).localeCompare(b.appointment_date + b.appointment_start) * (tab === "up" ? 1 : -1));
  return (
    <div className="narrow"><div className="page-h"><h1>حجوزاتي</h1></div>
      {!user && gt ? <p className="muted" style={{ fontSize: 14 }}>بتشوف الحجوزات اللي عملتها من المتصفح ده. <Link to={link("/login")}>سجّل دخول</Link> عشان تلاقيها في أي جهاز.</p> : null}
      <div className="tabs" role="tablist">{[["up", "القادمة"], ["past", "السابقة"], ["canc", "الملغاة"]].map(([v, l]) => <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)}>{l}</button>)}</div>
      {err ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{err}</span></div> : null}
      {!list ? <div className="card sk" style={{ height: 140 }} /> : !shown.length
        ? <div className="state"><span className="ic"><I n="calendar-plus" /></span><h3>{tab === "up" ? "مفيش حجوزات قادمة" : "مفيش حاجة هنا"}</h3><p className="muted">{tab === "up" ? "احجز جلستك الأولى في أقل من دقيقة." : "الحجوزات هتظهر هنا."}</p>{tab === "up" ? <Link className="btn" to={link("/book")}>احجز الآن</Link> : null}</div>
        : <div className="bk">{shown.map((b) => { const t = TAG[b.status] || TAG.pending; const act = ["pending", "confirmed"].includes(b.status); const past = b.appointment_date.slice(0, 10) < today();
          return (<article className="card bk" key={b.id}><div className="h"><h3>{clean(b.therapy_session?.name_ar || b.therapy_session?.name)}</h3><span className={`tag ${t[0]}`}><I n={t[1]} /> {t[2]}</span></div>
            <div className="meta"><span><I n="calendar-days" />{fmtDate(b.appointment_date.slice(0, 10))}</span><span><I n="clock" /><bdi>{fmtTime(b.appointment_start.slice(0, 5))}</bdi></span>{b.specialist ? <span><I n="user-doctor" />{b.specialist.name}</span> : null}<span dir="ltr"><I n="tag" />{b.booking_ref}</span>{b.therapy_session ? <span>{money(b.therapy_session.price)}</span> : null}</div>
            {b.feedback ? <div className="notice fbview" style={{ padding: "10px 14px" }}><span className="stars">{"★".repeat(b.feedback.rating)}{"☆".repeat(5 - b.feedback.rating)}</span>{b.feedback.comment ? <span>{b.feedback.comment}</span> : null}</div> : null}
            <div className="act">{act && !past ? <button className="btn sm ghost" onClick={() => cancel(b)}><I n="xmark" />إلغاء</button> : null}
              {b.status === "completed" ? <button className="btn sm sec" onClick={() => setRate(b)}><I n="star" />{b.feedback ? "تعديل تقييمك" : "قيّم الجلسة"}</button> : null}</div></article>); })}</div>}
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
