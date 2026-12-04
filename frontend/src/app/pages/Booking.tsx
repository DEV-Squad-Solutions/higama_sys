import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, errorText, saveGuestToken, type Service } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useCenter } from "../lib/center";
import { I, money, num, clean } from "../lib/ui";
import { scrollBehavior } from "../lib/motion";
import { SvcImg, useServices } from "./Public";

interface Slot { audience?: "all" | "men" | "women"; start_time: string; end_time: string; is_available: boolean; specialist_id?: number | null; specialist_name?: string | null }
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
  const onBehalf = !!user && ["admin", "super_admin", "specialist"].includes(user.role);   // staff add a booking for a client
  const asGuest = !user || onBehalf;
  const nav = useNavigate();
  const [q] = useSearchParams();
  const { list } = useServices();
  const [step, setStep] = useState(q.get("s") ? 2 : 1);
  const [sid, setSid] = useState<number | null>(q.get("s") ? Number(q.get("s")) : null);
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), []);
  const [date, setDate] = useState(iso(days[0]));
  const [slots, setSlots] = useState<Record<string, Slot[]>>({});
  const [time, setTime] = useState<string | null>(null);
  const [f, setF] = useState({ name: "", phone: "", email: "", gender: "", thinner: false, notes: "", pain: "", place: "" });
  const [complaints, setComplaints] = useState<string[]>([]);
  const [conditions, setConditions] = useState<string[]>([]);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [popts, setPopts] = useState<{ pay_at_center: boolean; online: string[]; email_ok?: boolean; refund_fee_percent?: number; deposit?: { mode: string; amount: number; channel: string; services: Record<string, number> } | null }>({ pay_at_center: true, online: [] });
  const [pay, setPay] = useState<string>("center");
  useEffect(() => { api.get("/payments/options").then((r) => { setPopts(r.data); setPay(r.data.pay_at_center ? "center" : r.data.online[0] || "center"); }).catch(() => {}); }, []);
  const s: Service | undefined = list?.find((x) => x.id === sid);
  const dep = !onBehalf && popts.deposit && s ? Math.min((popts.deposit.mode === "per_service" ? popts.deposit.services[String(s.id)] : popts.deposit.amount) || 0, s.price || Infinity) : 0;   // deposit due now for this service (0 = none)
  const eff = dep > 0 ? "wallet" : pay;

  const loadSlots = () => api.post<Record<string, Slot[]>>("/slots/batch", { dates: days.map(iso), ...(sid ? { therapy_session_id: sid } : {}) }).then((r) => setSlots(r.data)).catch(() => setSlots({}));
  // Slots are re-read whenever the service changes, step 2 is opened, or the page comes back to the foreground, so a stale list can't offer a taken time.
  useEffect(() => { loadSlots(); }, [days, sid, step]);
  useEffect(() => {
    const back = () => { if (document.visibilityState === "visible") loadSlots(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [days, sid]);
  const dayData = (d: string) => (slots[d] as unknown as Slot[] | undefined) ?? (slots as unknown as { slots?: Record<string, Slot[]> }).slots?.[d];
  const toggle = (arr: string[], set: (a: string[]) => void, v: string) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (asGuest) {
      if (f.name.trim().length < 2) e.name = "اكتب اسمك.";
      if (f.phone.replace(/\D/g, "").length < 8) e.phone = "اكتب رقم موبايل صحيح.";
      if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = "اكتب إيميل صحيح أو سيبه فاضي.";
    }
    if (!f.gender) e.gender = "اختر الجنس.";
    else if (blocked(date)) e.gender = aud(date) === "men" ? "اليوم ده للرجال فقط. ارجع وغيّر اليوم أو الجنس." : "اليوم ده للسيدات فقط. ارجع وغيّر اليوم أو الجنس.";
    setErrs(e);
    if (Object.keys(e).length || !s || !time) return;
    setBusy(true);
    try {
      const r = await api.post("/bookings" + (user ? "" : "/guest"), {
        ...(!asGuest ? {} : { guest_name: f.name.trim(), guest_phone: f.phone, ...(f.email.trim() ? { guest_email: f.email.trim() } : {}) }),
        therapy_session_id: s.id, appointment_date: date, appointment_start: time,
        gender: f.gender === "m" ? "male" : "female", blood_thinner: f.thinner,
        complaints, conditions: conditions.length ? conditions : ["لا يوجد"], goals: complaints.length ? complaints : ["عام"],
        payment_method: onBehalf || eff === "center" ? "center" : "online", return_base: eff === "center" ? undefined : location.origin + link("/").replace(/\/$/, ""), payment_channel: eff === "center" ? undefined : eff,
        pain_level: f.pain || undefined, injury_location: f.place || undefined, notes: f.notes || undefined,
      });
      if (r.data.guest_token && !onBehalf) saveGuestToken(r.data.guest_token);
      if (r.data.payment_url) { window.location.href = r.data.payment_url; return; }
      nav(link("/book/done"), { state: { b: r.data, s }, replace: true });
    } catch (x) {
      const taken = (x as { response?: { data?: { error?: string } } })?.response?.data?.error === "TIME_SLOT_NOT_AVAILABLE";
      setErrs({ form: taken ? "الموعد ده اتحجز من شوية. اختر وقت تاني من المتاح." : errorText(x) });
      if (taken) { setTime(null); setStep(2); loadSlots(); }
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
    }
    finally { setBusy(false); }
  };

  // Days can be set for men only or women only. Gender is picked once in step 1; without it (deep link) go back there.
  useEffect(() => { if (step === 2 && !f.gender) setStep(1); }, [step, f.gender]);
  // If the picked day is now off-limits for the chosen gender, jump to the first open day.
  useEffect(() => {
    if (step !== 2 || !f.gender) return;
    const g2 = f.gender === "m" ? "men" : "women";
    const bad = (k: string) => aud(k) !== "all" && aud(k) !== g2;
    if (bad(date)) { const okd = days.map(iso).find((k) => !bad(k) && (dayData(k) || []).some((x) => x.is_available)); if (okd) setDate(okd); }
  }, [step, f.gender, slots]);
  const aud = (d: string) => dayData(d)?.[0]?.audience || "all";
  const hasSplit = days.some((d) => aud(iso(d)) !== "all");
  const g = f.gender === "m" ? "men" : f.gender === "f" ? "women" : "";
  const blocked = (d: string) => !!g && aud(d) !== "all" && aud(d) !== g;
  if (step === 1 || !s) {
    return (
      <div className="narrow"><Steps n={1} /><h1 className="bh">اختر الخدمة</h1>
        <div className="fld" style={{ marginTop: 14 }}><span className="flbl">الجنس <span className="req">*</span></span>
          <div className="seg" role="radiogroup">{[["m", "ذكر"], ["f", "أنثى"]].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.gender === v} onClick={() => { setF({ ...f, gender: v }); setTime(null); }}>{l}</button>)}</div></div>
        <div className="stack" style={{ display: "grid", gap: 10, marginTop: 12, opacity: f.gender ? 1 : .55 }}>
          {(list || []).map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={sid === x.id} className="opt" disabled={!f.gender} onClick={() => { setSid(x.id); setStep(2); }}>
              <SvcImg s={x} size={52} /><span className="t"><b>{clean(x.name_ar || x.name)}</b><small>{num(x.duration_minutes)} دقيقة · {money(x.price)}</small></span></button>))}
          {!list ? <div className="card sk" style={{ height: 120 }} /> : null}
        </div></div>
    );
  }
  const today = blocked(date) ? [] : dayData(date) || [];
  const ok = !!time;
  const chosen = today.find((x) => x.start_time === time);
  if (step === 2) {
    return (
      <div className="narrow"><Steps n={2} />{errs.form ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{errs.form}</span></div> : null}<button className="back" onClick={() => setStep(1)}><I n="arrow-right" /> تغيير الخدمة</button>
        <h1 className="bh">اختر الموعد</h1><p className="muted">{clean(s.name_ar)} · {num(s.duration_minutes)} دقيقة</p>
        <div className="days" role="group" aria-label="اختر اليوم">
          {(hasSplit ? (g ? days.filter((d) => !blocked(iso(d))) : []) : days).map((d) => { const k = iso(d); const n = (dayData(k) || []).filter((x) => x.is_available).length; const a = aud(k); const bl = blocked(k);
            return <button key={k} className="day" aria-pressed={date === k} disabled={bl || (dayData(k) && !n)} onClick={() => { setDate(k); setTime(null); }}><small>{DAY[d.getDay()]}</small><b>{num(d.getDate())}</b>{bl ? <span className="st">{a === "men" ? "رجال" : "سيدات"}</span> : dayData(k) && !n ? <span className="st">مكتمل</span> : a !== "all" && dayData(k) ? <span className="st aud-tag">{a === "men" ? "رجال" : "سيدات"}</span> : null}</button>; })}
        </div>
        {!dayData(date) ? <div className="card sk" style={{ height: 140 }} /> : blocked(date) ? <div className="state"><h3>اليوم ده {aud(date) === "men" ? "للرجال" : "للسيدات"} فقط</h3><p className="muted">اختر يوم تاني.</p></div> : !today.length
          ? <div className="state"><span className="ic"><I n="calendar-xmark" /></span><h3>لا مواعيد في اليوم ده</h3><p className="muted">جرّب يوم تاني.</p></div>
          : <div className="slots">{today.map((x) => <button key={x.start_time} className="slot" disabled={!x.is_available} aria-pressed={time === x.start_time} onClick={() => { setTime(x.start_time); if (!f.gender && aud(date) !== "all") setF({ ...f, gender: aud(date) === "men" ? "m" : "f" }); }}>{fmtTime(x.start_time)}{x.specialist_name ? <small className="who">{x.specialist_name}</small> : null}</button>)}</div>}
        <div style={{ height: 100 }} />
        <div className="sticky-act"><div className="in"><div className="sum">{ok ? <><b>{fmtDate(date)} · <bdi>{fmtTime(time!)}</bdi></b><span className="muted">{clean(s.name_ar)}</span></> : <span className="muted">اختر وقتاً متاحاً للمتابعة</span>}</div>
          <button className="btn" disabled={!ok} onClick={() => setStep(3)}>التالي <I n="arrow-left" /></button></div></div></div>
    );
  }
  const fld = (k: "name" | "phone" | "email", label: string, extra: object = {}, req = true) => (
    <div className={`fld ${errs[k] ? "bad" : ""}`}><label htmlFor={`b-${k}`}>{label} {req ? <span className="req">*</span> : null}</label>
      <input id={`b-${k}`} className="inp" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} /><div className="msg">{errs[k] ? <><I n="circle-exclamation" />{errs[k]}</> : null}</div></div>);
  return (
    <div className="narrow"><Steps n={3} /><h1 className="bh">بياناتك والتأكيد</h1>
      {errs.form ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{errs.form}</span></div> : null}
      <div className="card"><div className="sumline"><span>الخدمة</span><b>{clean(s.name_ar)}</b></div>
        <div className="sumline"><span>الموعد</span><b>{fmtDate(date)} · <bdi>{fmtTime(time || "00:00")}</bdi> <button className="muted" style={{ fontWeight: 400, fontSize: 13 }} onClick={() => setStep(2)}>(تغيير)</button></b></div>
        {chosen?.specialist_name ? <div className="sumline"><span>المتخصص</span><b>{chosen.specialist_name}</b></div> : null}
        <div className="sumline"><span>الجنس</span><b>{f.gender === "m" ? "ذكر" : "أنثى"} <button className="muted" style={{ fontWeight: 400, fontSize: 13 }} onClick={() => setStep(1)}>(تغيير)</button></b></div>
        {user && !onBehalf ? <div className="sumline"><span>باسم</span><b>{user.name}</b></div> : null}</div>
      {asGuest ? <div className="card" style={{ marginTop: 12 }}><h3 style={{ margin: "0 0 4px" }}>{onBehalf ? "بيانات العميل" : "بياناتك"}</h3>
        {onBehalf ? <p className="muted" style={{ margin: "0 0 12px", fontSize: 14 }}>الحجز بيتسجل باسم العميل ورقمه (الدفع في المركز).</p> : <p className="muted" style={{ margin: "0 0 12px", fontSize: 14 }}>اكتب اسمك ورقم موبايلك، أو <Link to={link("/login")}>سجّل دخول</Link> / <Link to={link("/signup")}>أنشئ حساب</Link>.</p>}
        {fld("name", "الاسم", { autoComplete: "name", maxLength: 60 })}{fld("phone", "رقم الموبايل", { dir: "ltr", inputMode: "tel", placeholder: "01XXXXXXXXX", autoComplete: "tel", maxLength: 16 })}{!onBehalf ? fld("email", "الإيميل (لتأكيد الحجز)", { dir: "ltr", type: "email", inputMode: "email", placeholder: "name@example.com", autoComplete: "email", maxLength: 120 }, false) : null}</div> : null}
      {errs.gender ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{errs.gender}</span></div> : null}
      <div className="fld"><span className="flbl">الشكوى الرئيسية <span className="opt-l">(اختياري)</span></span>
        <div className="chips">{COMPLAINTS.map((x) => <button key={x} type="button" className="cb" aria-pressed={complaints.includes(x)} onClick={() => toggle(complaints, setComplaints, x)}>{x}</button>)}</div></div>
      <div className="fld"><button type="button" className="sw" role="switch" aria-checked={f.thinner} onClick={() => setF({ ...f, thinner: !f.thinner })}><span><b>باخد علاج سيولة للدم</b><br /><span className="muted" style={{ fontSize: 14 }}>مثل: وارفارين، هيبارين، أسبرين بجرعة عالية</span></span><span className="knob" /></button></div>
      <details className="more"><summary><I n="notes-medical" /> معلومات صحية إضافية (اختياري)</summary><div className="bd">
        <div className="fld"><span className="flbl">التاريخ المرضي</span><div className="chips">{CONDITIONS.map((x) => <button key={x} type="button" className="cb" aria-pressed={conditions.includes(x)} onClick={() => toggle(conditions, setConditions, x)}>{x}</button>)}</div></div>
        <div className="fld"><span className="flbl">مستوى الألم</span><div className="seg" role="radiogroup">{[["خفيف", "خفيف"], ["متوسط", "متوسط"], ["شديد", "شديد"]].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.pain === v} onClick={() => setF({ ...f, pain: v })}>{l}</button>)}</div></div>
        <div className="fld"><label htmlFor="b-pl">مكان الألم</label><input id="b-pl" className="inp" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder="مثال: أسفل الظهر" /></div>
        <div className="fld"><label htmlFor="b-nt">ملاحظات</label><textarea id="b-nt" className="inp" value={f.notes} maxLength={500} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="أي معلومة تحب نعرفها..." /></div></div></details>
      {dep > 0 ? <div className="fld" style={{ marginTop: 14 }}><span className="flbl">عربون جدية الحجز</span><p className="muted" style={{ fontSize: 15 }}><b>العربون إجباري:</b> لازم تدفع <b>{money(dep)}</b> أونلاين من خلال بوابة دفع آمنة (فودافون كاش / محفظة موبايل) عشان الحجز يتأكد، والباقي بتدفعه في المركز. العربون بيروح مباشرة لحساب المركز، ومفيش حجز من غير الدفع. بياناتك المالية بتتكتب في صفحة البوابة مش عندنا. الحجز بيتأكد أوتوماتيك أول ما الدفع ينجح. لو اتلغى بعد الدفع بيتم رد العربون بعد خصم {popts.refund_fee_percent ?? 10}%.</p>{popts.email_ok === false && (dep > 0 || pay !== "center") ? <p className="notice err" role="note" data-testid="mail-warn">تنبيه قبل الدفع: خدمة الإيميل واقفة دلوقتي، يعني مش هيوصلك إيميل تأكيد. الحجز بيتأكد بعد نجاح الدفع، وبتلاقيه في «حجوزاتي».</p> : null}</div> : popts.online.length && !onBehalf ? <div className="fld" style={{ marginTop: 14 }}><span className="flbl">طريقة الدفع</span>
        <div className="chips" role="radiogroup">{[...(popts.pay_at_center ? [["center", "الدفع في المركز"]] : []), ...popts.online.map((c) => [c, { card: "كارت", wallet: "محفظة موبايل", instapay: "إنستا باي" }[c] || c])].map(([v, l]) =>
          <button key={v} type="button" role="radio" className="cb" aria-checked={pay === v} aria-pressed={pay === v} onClick={() => setPay(v)}>{l}</button>)}</div>
        {popts.email_ok === false && (dep > 0 || pay !== "center") ? <p className="notice err" role="note" data-testid="mail-warn">تنبيه قبل الدفع: خدمة الإيميل واقفة دلوقتي، يعني مش هيوصلك إيميل تأكيد. الحجز بيتأكد بعد نجاح الدفع، وبتلاقيه في «حجوزاتي».</p> : null}
        {pay !== "center" ? <p className="muted" style={{ fontSize: 14 }}>هتتحول لصفحة الدفع الآمنة لدفع {money(s.price)} كاملة، والحجز بيتأكد بعد الدفع. لو اتلغى بعد الدفع بيتم رد المبلغ بعد خصم {popts.refund_fee_percent ?? 10}%.</p> : null}</div> : null}
      <div style={{ height: 100 }} />
      <div className="sticky-act"><div className="in"><div className="sum"><span className="muted">{dep > 0 ? "العربون الآن" : "الإجمالي"}</span><b>{money(dep > 0 ? dep : s.price)}</b></div>
        <button className="btn" disabled={busy} onClick={submit}>{busy ? "جارٍ الحجز..." : eff === "center" ? <>تأكيد الحجز <I n="check" /></> : <>ادفع وأكّد <I n="lock" /></>}</button></div></div></div>
  );
}
