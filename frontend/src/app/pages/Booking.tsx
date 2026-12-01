import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, errorText, saveGuestToken, type Service } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useCenter } from "../lib/center";
import { I, money, num, clean } from "../lib/ui";
import { SvcImg, useServices, own } from "./Public";

interface Doc { id: number; name: string; title: string | null; bio: string | null; photo_url: string | null }
interface Slot { start_time: string; end_time: string; is_available: boolean }
const COMPLAINTS = ["آلام الظهر", "آلام الرقبة", "الصداع والشقيقة", "الإرهاق وضعف المناعة", "ضعف الدورة الدموية", "مشاكل النوم", "التوتر والقلق", "مشاكل الهضم"];
const CONDITIONS = ["ضغط دم", "سكر", "أمراض قلب", "أنيميا", "لا يوجد"];
const DAY = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fmtTime = (t: string) => { const [h, m] = t.split(":").map(Number); return `${num(h % 12 || 12)}:${String(m).padStart(2, "0").replace(/\d/g, (c) => num(c))} ${h < 12 ? "ص" : "م"}`; };
export const fmtDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" });

const Steps = ({ n }: { n: number }) => (
  <div className="steps"><div className="top"><span>الخطوة {num(n)} من ٣</span><span>{["اختر الخدمة", "اختر الموعد", "بياناتك والتأكيد"][n - 1]}</span></div>
    <div className="bar">{[1, 2, 3].map((i) => <i key={i} className={i <= n ? "on" : ""} />)}</div></div>
);

export default function Booking() {
  const { link } = useCenter();
  const { user } = useAuth();
  const nav = useNavigate();
  const [q] = useSearchParams();
  const { list } = useServices();
  const [step, setStep] = useState(q.get("s") ? 2 : 1);
  const [sid, setSid] = useState<number | null>(q.get("s") ? Number(q.get("s")) : null);
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), []);
  const [date, setDate] = useState(iso(days[0]));
  const [slots, setSlots] = useState<Record<string, Slot[]>>({});
  const [time, setTime] = useState<string | null>(null);
  const [f, setF] = useState({ name: "", phone: "", gender: "", thinner: false, notes: "", pain: "", place: "" });
  const [complaints, setComplaints] = useState<string[]>([]);
  const [conditions, setConditions] = useState<string[]>([]);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [popts, setPopts] = useState<{ pay_at_center: boolean; online: string[]; refund_fee_percent?: number }>({ pay_at_center: true, online: [] });
  const [pay, setPay] = useState<string>("center");
  useEffect(() => { api.get("/payments/options").then((r) => { setPopts(r.data); setPay(r.data.pay_at_center ? "center" : r.data.online[0] || "center"); }).catch(() => {}); }, []);
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [doc, setDoc] = useState<number | null>(null);
  useEffect(() => { api.get<{ specialists: Doc[]; auto: number | null }>("/specialists").then((r) => { setDocs(r.data.specialists); if (r.data.auto) setDoc(r.data.auto); }).catch(() => setDocs([])); }, []);
  const needDoc = !!docs && docs.length > 1 && !doc;   // several doctors: the customer must pick one
  const s: Service | undefined = list?.find((x) => x.id === sid);

  useEffect(() => {
    if (docs === null || (docs.length > 1 && !doc)) { setSlots({}); return; }
    api.post<Record<string, Slot[]>>("/slots/batch", { dates: days.map(iso), specialist_id: doc || undefined }).then((r) => setSlots(r.data)).catch(() => setSlots({}));
  }, [days, doc, docs]);
  const dayData = (d: string) => (slots[d] as unknown as Slot[] | undefined) ?? (slots as unknown as { slots?: Record<string, Slot[]> }).slots?.[d];
  const toggle = (arr: string[], set: (a: string[]) => void, v: string) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!user) {
      if (f.name.trim().length < 2) e.name = "اكتب اسمك.";
      if (f.phone.replace(/\D/g, "").length < 8) e.phone = "اكتب رقم موبايل صحيح.";
    }
    if (!f.gender) e.gender = "اختر الجنس.";
    setErrs(e);
    if (Object.keys(e).length || !s || !time) return;
    setBusy(true);
    try {
      const r = await api.post("/bookings" + (user ? "" : "/guest"), {
        ...(user ? {} : { guest_name: f.name.trim(), guest_phone: f.phone }),
        therapy_session_id: s.id, specialist_id: doc || undefined, appointment_date: date, appointment_start: time,
        gender: f.gender === "m" ? "male" : "female", blood_thinner: f.thinner,
        complaints, conditions: conditions.length ? conditions : ["لا يوجد"], goals: complaints.length ? complaints : ["عام"],
        payment_method: pay === "center" ? "center" : "online", return_base: pay === "center" ? undefined : location.origin + link("/").replace(/\/$/, ""), payment_channel: pay === "center" ? undefined : pay,
        pain_level: f.pain || undefined, injury_location: f.place || undefined, notes: f.notes || undefined,
      });
      if (r.data.guest_token) saveGuestToken(r.data.guest_token);
      if (r.data.payment_url) { window.location.href = r.data.payment_url; return; }
      nav(link("/book/done"), { state: { b: r.data, s }, replace: true });
    } catch (x) { setErrs({ form: errorText(x) }); window.scrollTo({ top: 0, behavior: "smooth" }); }
    finally { setBusy(false); }
  };

  if (step === 1 || !s) {
    return (
      <div className="narrow"><Steps n={1} /><h1 className="bh">اختر الخدمة</h1>
        <div className="stack" style={{ display: "grid", gap: 10, marginTop: 12 }}>
          {(list || []).map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={sid === x.id} className="opt" onClick={() => { setSid(x.id); setStep(2); }}>
              <SvcImg s={x} size={52} /><span className="t"><b>{clean(x.name_ar || x.name)}</b><small>{num(x.duration_minutes)} دقيقة · {money(x.price)}</small></span></button>))}
          {!list ? <div className="card sk" style={{ height: 120 }} /> : null}
        </div></div>
    );
  }
  const today = dayData(date) || [];
  const ok = !!time;
  if (step === 2) {
    return (
      <div className="narrow"><Steps n={2} /><button className="back" onClick={() => setStep(1)}><I n="arrow-right" /> تغيير الخدمة</button>
        <h1 className="bh">اختر الموعد</h1><p className="muted">{clean(s.name_ar)} · {num(s.duration_minutes)} دقيقة</p>
        {docs && docs.length > 1 ? <div className="fld"><span className="flbl">اختر المتخصص <span className="req">*</span></span>
          <div className="docs" role="radiogroup" aria-label="اختر المتخصص">{docs.map((d) => <button key={d.id} type="button" role="radio" className="doc" aria-checked={doc === d.id} onClick={() => { setDoc(d.id); setTime(null); }}>
            <span className="avatar">{d.photo_url ? <img src={own(d.photo_url) || ""} alt="" /> : d.name.slice(0, 1)}</span><span className="t"><b>{d.name}</b>{d.title ? <small>{d.title}</small> : null}</span></button>)}</div></div>
          : docs && docs.length === 1 ? <p className="muted"><I n="user-doctor" /> مع {docs[0].name}{docs[0].title ? ` · ${docs[0].title}` : ""}</p> : null}
        <div className="days" role="group" aria-label="اختر اليوم">
          {days.map((d) => { const k = iso(d); const n = (dayData(k) || []).filter((x) => x.is_available).length;
            return <button key={k} className="day" aria-pressed={date === k} disabled={dayData(k) && !n} onClick={() => { setDate(k); setTime(null); }}><small>{DAY[d.getDay()]}</small><b>{num(d.getDate())}</b>{dayData(k) && !n ? <span className="st">مكتمل</span> : null}</button>; })}
        </div>
        {needDoc ? <div className="state"><h3>اختار المتخصص الأول</h3><p className="muted">هتظهرلك مواعيده المتاحة.</p></div> : !dayData(date) ? <div className="card sk" style={{ height: 140 }} /> : !today.length
          ? <div className="state"><h3>لا مواعيد في اليوم ده</h3><p className="muted">جرّب يوم تاني.</p></div>
          : <div className="slots">{today.map((x) => <button key={x.start_time} className="slot" disabled={!x.is_available} aria-pressed={time === x.start_time} onClick={() => setTime(x.start_time)}>{fmtTime(x.start_time)}</button>)}</div>}
        <div style={{ height: 100 }} />
        <div className="sticky-act"><div className="in"><div className="sum">{ok ? <><b>{fmtDate(date)} · {fmtTime(time!)}</b><span className="muted">{clean(s.name_ar)}</span></> : <span className="muted">اختر وقتاً متاحاً للمتابعة</span>}</div>
          <button className="btn" disabled={!ok} onClick={() => setStep(3)}>التالي <I n="arrow-left" /></button></div></div></div>
    );
  }
  const fld = (k: "name" | "phone", label: string, extra: object = {}) => (
    <div className={`fld ${errs[k] ? "bad" : ""}`}><label htmlFor={`b-${k}`}>{label} <span className="req">*</span></label>
      <input id={`b-${k}`} className="inp" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} /><div className="msg">{errs[k] ? <><I n="circle-exclamation" />{errs[k]}</> : null}</div></div>);
  return (
    <div className="narrow"><Steps n={3} /><h1 className="bh">بياناتك والتأكيد</h1>
      {errs.form ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{errs.form}</span></div> : null}
      <div className="card"><div className="sumline"><span>الخدمة</span><b>{clean(s.name_ar)}</b></div>
        <div className="sumline"><span>الموعد</span><b>{fmtDate(date)} · {fmtTime(time || "00:00")} <button className="muted" style={{ fontWeight: 400, fontSize: 13 }} onClick={() => setStep(2)}>(تغيير)</button></b></div>
        {doc && docs ? <div className="sumline"><span>المتخصص</span><b>{docs.find((d) => d.id === doc)?.name}</b></div> : null}
        {user ? <div className="sumline"><span>باسم</span><b>{user.name}</b></div> : null}</div>
      {!user ? <div className="card" style={{ marginTop: 12 }}><h3 style={{ margin: "0 0 4px" }}>بياناتك</h3>
        <p className="muted" style={{ margin: "0 0 12px", fontSize: 14 }}>اكتب اسمك ورقم موبايلك، أو <Link to={link("/login")}>سجّل دخول</Link> / <Link to={link("/signup")}>أنشئ حساب</Link>.</p>
        {fld("name", "الاسم", { autoComplete: "name", maxLength: 60 })}{fld("phone", "رقم الموبايل", { dir: "ltr", inputMode: "tel", placeholder: "01XXXXXXXXX", autoComplete: "tel", maxLength: 16 })}</div> : null}
      <div className={`fld ${errs.gender ? "bad" : ""}`} style={{ marginTop: 14 }}><span className="flbl">الجنس <span className="req">*</span></span>
        <div className="seg" role="radiogroup">{[["m", "ذكر"], ["f", "أنثى"]].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.gender === v} onClick={() => setF({ ...f, gender: v })}>{l}</button>)}</div>
        <div className="msg">{errs.gender ? <><I n="circle-exclamation" />{errs.gender}</> : null}</div></div>
      <div className="fld"><span className="flbl">الشكوى الرئيسية <span className="opt-l">(اختياري)</span></span>
        <div className="chips">{COMPLAINTS.map((x) => <button key={x} type="button" className="cb" aria-pressed={complaints.includes(x)} onClick={() => toggle(complaints, setComplaints, x)}>{x}</button>)}</div></div>
      <div className="fld"><button type="button" className="sw" role="switch" aria-checked={f.thinner} onClick={() => setF({ ...f, thinner: !f.thinner })}><span><b>باخد علاج سيولة للدم</b><br /><span className="muted" style={{ fontSize: 14 }}>مثل: وارفارين، هيبارين، أسبرين بجرعة عالية</span></span><span className="knob" /></button></div>
      <details className="more"><summary><I n="notes-medical" /> معلومات صحية إضافية (اختياري)</summary><div className="bd">
        <div className="fld"><span className="flbl">التاريخ المرضي</span><div className="chips">{CONDITIONS.map((x) => <button key={x} type="button" className="cb" aria-pressed={conditions.includes(x)} onClick={() => toggle(conditions, setConditions, x)}>{x}</button>)}</div></div>
        <div className="fld"><span className="flbl">مستوى الألم</span><div className="seg" role="radiogroup">{[["خفيف", "خفيف"], ["متوسط", "متوسط"], ["شديد", "شديد"]].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.pain === v} onClick={() => setF({ ...f, pain: v })}>{l}</button>)}</div></div>
        <div className="fld"><label htmlFor="b-pl">مكان الألم</label><input id="b-pl" className="inp" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder="مثال: أسفل الظهر" /></div>
        <div className="fld"><label htmlFor="b-nt">ملاحظات</label><textarea id="b-nt" className="inp" value={f.notes} maxLength={500} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="أي معلومة تحب نعرفها..." /></div></div></details>
      {popts.online.length ? <div className="fld" style={{ marginTop: 14 }}><span className="flbl">طريقة الدفع</span>
        <div className="chips" role="radiogroup">{[...(popts.pay_at_center ? [["center", "الدفع في المركز"]] : []), ...popts.online.map((c) => [c, { card: "كارت", wallet: "محفظة موبايل", instapay: "إنستا باي" }[c] || c])].map(([v, l]) =>
          <button key={v} type="button" role="radio" className="cb" aria-checked={pay === v} aria-pressed={pay === v} onClick={() => setPay(v)}>{l}</button>)}</div>
        {pay !== "center" ? <p className="muted" style={{ fontSize: 14 }}>هتتحول لصفحة الدفع الآمنة لدفع {money(s.price)} كاملة، والحجز بيتأكد بعد الدفع. لو اتلغى بعد الدفع بيتم رد المبلغ بعد خصم {popts.refund_fee_percent ?? 10}%.</p> : null}</div> : null}
      <div style={{ height: 100 }} />
      <div className="sticky-act"><div className="in"><div className="sum"><span className="muted">الإجمالي</span><b>{money(s.price)}</b></div>
        <button className="btn" disabled={busy} onClick={submit}>{busy ? "جارٍ الحجز..." : pay === "center" ? <>تأكيد الحجز <I n="check" /></> : <>ادفع وأكّد <I n="lock" /></>}</button></div></div></div>
  );
}
