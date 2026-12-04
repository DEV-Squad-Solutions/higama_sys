import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useCenter } from "../lib/center";
import { useAuth, homeFor, type OtpStart } from "../lib/auth";
import { api, errorText } from "../lib/api";
import { I } from "../lib/ui";
import { useToast } from "../lib/toast";

const Head = ({ icon, title, sub }: { icon: string; title: string; sub: string }) => (
  <div className="auth-head"><span className="auth-ic"><I n={icon} /></span><h1>{title}</h1><p className="muted">{sub}</p></div>
);

const AR = "٠١٢٣٤٥٦٧٨٩";
const digits = (v: string) => v.replace(/[٠-٩]/g, (c) => String(AR.indexOf(c))).replace(/\D/g, "").slice(0, 6);
const apiMsg = (x: unknown): { error?: string; wait?: number; message?: string } => (x as { response?: { data?: { error?: string; wait?: number; message?: string } } })?.response?.data ?? {};

/** Step 2 of sign-up (and of sign-in for an unconfirmed email): the 6-digit code sent to the client's email. */
function OtpStep({ start, onBack }: { start: OtpStart; onBack: () => void }) {
  const { link } = useCenter();
  const { confirmOtp, resendOtp } = useAuth();
  const nav = useNavigate();
  const [code, setCode] = useState(""); const [err, setErr] = useState(""); const [info, setInfo] = useState(""); const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(start.wait || 60);
  const [dev, setDev] = useState(start.dev_code || "");
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { box.current?.focus(); }, []);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const go = async (c: string) => {
    if (c.length !== 6 || busy) return;
    setBusy(true); setErr("");
    try { const u = await confirmOtp(start.email, c); nav(link(homeFor(u)), { replace: true }); }
    catch (x) { const d = apiMsg(x); setErr(d.message || errorText(x)); setCode(""); box.current?.focus(); }
    finally { setBusy(false); }
  };
  const change = (v: string) => { const c = digits(v); setCode(c); setErr(""); if (c.length === 6) void go(c); };
  const resend = async () => {
    setErr(""); setInfo("");
    try { const r = await resendOtp(start.email); setWait(r.wait || 60); if (r.dev_code) setDev(r.dev_code); setInfo("بعتنالك كود جديد."); }
    catch (x) { const d = apiMsg(x); if (d.wait) setWait(d.wait); setErr(d.message || errorText(x)); }
  };
  return (
    <div className="auth-page"><div className="auth-wrap"><form className="card auth-card" onSubmit={(e) => { e.preventDefault(); void go(code); }} noValidate>
      <Head icon="envelope" title="أكّد إيميلك" sub={`بعتنالك كود من 6 أرقام على ${start.email_masked}. اكتبه هنا عشان نفعّل حسابك. الكود صالح 10 دقايق.`} />
      {err ? <div className="auth-err" role="alert"><I n="circle-exclamation" />{err}</div> : null}
      {info && !err ? <div className="auth-ok" role="status"><I n="circle-check" /> {info}</div> : null}
      <div className={`fld ${err ? "bad" : ""}`}>
        <label htmlFor="otp">كود التأكيد</label>
        <input ref={box} className="inp otp-inp" id="otp" value={code} onChange={(e) => change(e.target.value)} inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={12} placeholder="••••••" aria-describedby="otp-help" />
        <div className="msg" id="otp-help">لو مجاش، راجع الـSpam.</div>
        {dev ? <div className="notice ok" role="status" style={{ marginTop: 8 }}><I n="flask" /><span>وضع التجربة على ستيجينج: الكود هو <bdi dir="ltr"><b>{dev}</b></bdi></span></div> : null}
      </div>
      <button className="btn auth-btn" type="submit" disabled={busy || code.length !== 6}><I n="circle-check" />{busy ? "لحظة..." : "تأكيد وفتح الحساب"}</button>
      <p className="auth-note">
        {wait > 0 ? <span className="muted">تقدر تطلب كود جديد بعد {wait} ثانية</span> : <button type="button" className="auth-link" onClick={resend}><b>ابعت الكود تاني</b></button>}
        <br /><button type="button" className="auth-link" onClick={onBack}>غيّر الإيميل / رجوع</button>
      </p>
    </form></div></div>
  );
}

export function Login() {
  const { link } = useCenter();
  const { login } = useAuth();
  const nav = useNavigate();
  const [otp, setOtp] = useState<OtpStart | null>(null);
  const [id, setId] = useState(""); const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return; setErr("");
    if (!id.trim() || !pw) { setErr("اكتب الإيميل أو رقم الموبايل والباسورد."); return; }
    setBusy(true);
    try { const u = await login(id.trim(), pw); nav(link(homeFor(u)), { replace: true }); }
    catch (x) { const d = apiMsg(x); if (d.error === "EMAIL_NOT_VERIFIED") { setOtp({ email: (d as { email?: string }).email ?? id.trim(), email_masked: (d as { email_masked?: string }).email_masked ?? id.trim(), wait: d.wait ?? 60, dev_code: (d as { dev_code?: string }).dev_code }); return; }
      setErr(errorText(x) === "Invalid credentials" ? "البيانات غلط. اتأكد من الإيميل أو الموبايل والباسورد." : errorText(x)); }
    finally { setBusy(false); }
  };
  if (otp) return <OtpStep start={otp} onBack={() => setOtp(null)} />;
  return (
    <div className="auth-page"><div className="auth-wrap"><div className="card auth-card">
      <form id="login-form" onSubmit={submit} noValidate>
        <Head icon="lock" title="تسجيل الدخول" sub="ادخل بحسابك. النظام بيعرف لوحده لو أنت سوبر أدمن أو أدمن أو عميل." />
        {err ? <div className="auth-err" role="alert"><I n="circle-exclamation" />{err}</div> : null}
        <div className="fld"><label htmlFor="l-id">الإيميل أو رقم الموبايل</label><input className="inp" id="l-id" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" dir="ltr" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></div>
        <div className="fld"><label htmlFor="l-pw">الباسورد</label><input className="inp" id="l-pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></div>
        <button className="btn auth-btn" type="submit" disabled={busy}><I n="right-to-bracket" />{busy ? "لحظة..." : "تسجيل الدخول"}</button>
        <p className="auth-alt">ما عندكش حساب؟ <Link to={link("/signup")}>أنشئ حساب جديد</Link></p>
        <p className="auth-note"><Link to={link("/forgot-password")}>نسيت الباسورد؟</Link><br /><Link to={link("/")}><I n="house" /> رجوع للموقع</Link></p>
      </form>
    </div></div></div>
  );
}

export function Signup() {
  const { link } = useCenter();
  const { signup } = useAuth();
  const [otp, setOtp] = useState<OtpStart | null>(null);
  const [f, setF] = useState({ name: "", phone: "", email: "", pw: "", pw2: "" });
  const [errs, setErrs] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const x: Record<string, string> = {};
    if (f.name.trim().length < 2) x.name = "اكتب اسمك.";
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) x.email = "اكتب إيميل صحيح. هنبعتله كود تأكيد.";
    if (f.pw.length < 8) x.pw = "الباسورد 8 حروف أو أرقام على الأقل.";
    if (f.pw !== f.pw2) x.pw2 = "الباسوردين مش متطابقين.";
    setErrs(x);
    if (Object.keys(x).length) return;
    setBusy(true);
    try { setOtp(await signup({ name: f.name.trim(), phone: f.phone.trim() || undefined, email: f.email.trim(), password: f.pw })); }
    catch (z) { setErrs({ form: errorText(z) }); }
    finally { setBusy(false); }
  };
  const fld = (k: keyof typeof f, label: string, type = "text", extra: object = {}) => (
    <div className={`fld ${errs[k] ? "bad" : ""}`}><label htmlFor={`s-${k}`}>{label}</label><input className="inp" id={`s-${k}`} type={type} value={f[k]} onChange={set(k)} {...extra} /><div className="msg">{errs[k] ? <><I n="circle-exclamation" />{errs[k]}</> : null}</div></div>
  );
  if (otp) return <OtpStep start={otp} onBack={() => setOtp(null)} />;
  return (
    <div className="auth-page"><div className="auth-wrap"><form className="card auth-card" onSubmit={submit} noValidate>
      <Head icon="user-plus" title="إنشاء حساب عميل" sub="سجّل عشان تحجز وتتابع حجوزاتك وتقيّم جلساتك. تقدر كمان تحجز بالاسم ورقم الموبايل من غير حساب." />
      {errs.form ? <div className="auth-err" role="alert"><I n="circle-exclamation" />{errs.form}</div> : null}
      {fld("name", "الاسم", "text", { autoComplete: "name" })}
      {fld("phone", "رقم الموبايل (اختياري)", "tel", { dir: "ltr", inputMode: "tel", placeholder: "01XXXXXXXXX", autoComplete: "tel" })}
      {fld("email", "الإيميل (هيوصله كود تأكيد)", "email", { dir: "ltr", autoComplete: "username" })}
      {fld("pw", "الباسورد", "password", { autoComplete: "new-password" })}
      {fld("pw2", "تأكيد الباسورد", "password", { autoComplete: "new-password" })}
      <button className="btn auth-btn" type="submit" disabled={busy}><I n="user-plus" />{busy ? "لحظة..." : "إنشاء الحساب"}</button>
      <p className="auth-note">عندك حساب؟ <Link to={link("/login")}><b>سجّل دخول</b></Link></p>
    </form></div></div>
  );
}

export function ForgotPassword() {
  const { link } = useCenter();
  const toast = useToast();
  const [email, setEmail] = useState(""); const [done, setDone] = useState(false); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (!email.includes("@")) { setErr("اكتب الإيميل اللي سجلت به."); return; }
    setBusy(true);
    try { await api.post("/auth/forgot-password", { email: email.trim() }); setDone(true); toast("ok", "بعتنالك رابط تعيين الباسورد على الإيميل."); }
    catch (x) { toast("err", errorText(x)); } finally { setBusy(false); }
  };
  return (
    <div className="auth-page"><div className="auth-wrap"><form className="card auth-card" onSubmit={submit} noValidate>
      <Head icon="key" title="نسيت الباسورد" sub="اكتب إيميلك وهنبعتلك رابط لتعيين باسورد جديد." />
      {err ? <div className="auth-err" role="alert"><I n="circle-exclamation" />{err}</div> : null}
      {done ? <div className="auth-ok" role="status"><I n="circle-check" /> لو الإيميل ده مسجّل عندنا، هتوصلك رسالة فيها الرابط (صالح 15 دقيقة). راجع الـSpam كمان.</div> : <>
        <div className="fld"><label htmlFor="f-em">الإيميل</label><input className="inp" id="f-em" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></div>
        <button className="btn auth-btn" type="submit" disabled={busy}><I n="paper-plane" />{busy ? "لحظة..." : "ابعت الرابط"}</button></>}
      <p className="auth-note"><Link to={link("/login")}>رجوع لتسجيل الدخول</Link></p>
    </form></div></div>
  );
}

export function ResetPassword() {
  const { link } = useCenter();
  const [q] = useSearchParams();
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState(""); const [err, setErr] = useState(""); const [done, setDone] = useState(false); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (pw.length < 8) { setErr("الباسورد 8 حروف أو أرقام على الأقل."); return; }
    if (pw !== pw2) { setErr("الباسوردين مش متطابقين."); return; }
    setBusy(true);
    try { await api.post("/auth/reset-password", { token: q.get("token"), email: q.get("email"), password: pw, password_confirmation: pw2 }); setDone(true); }
    catch (x) { setErr("الرابط غلط أو انتهت صلاحيته. اطلب رابط جديد."); void x; } finally { setBusy(false); }
  };
  return (
    <div className="auth-page"><div className="auth-wrap"><form className="card auth-card" onSubmit={submit} noValidate>
      <Head icon="key" title="باسورد جديد" sub="اختار باسورد جديد لحسابك." />
      {err ? <div className="auth-err" role="alert"><I n="circle-exclamation" />{err}</div> : null}
      {done ? <div className="auth-ok" role="status"><I n="circle-check" /> تم تغيير الباسورد. <Link to={link("/login")}><b>سجّل دخول</b></Link></div> : <>
        <div className="fld"><label htmlFor="r-pw">الباسورد الجديد</label><input className="inp" id="r-pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
        <div className="fld"><label htmlFor="r-pw2">تأكيد الباسورد</label><input className="inp" id="r-pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></div>
        <button className="btn auth-btn" type="submit" disabled={busy}>{busy ? "لحظة..." : "حفظ"}</button></>}
    </form></div></div>
  );
}

export function VerifyEmail() {
  const { link } = useCenter();
  const [q] = useSearchParams();
  const [st, setSt] = useState<"wait" | "ok" | "bad">("wait");
  useEffect(() => {
    api.post("/auth/email/verify", { id: q.get("id"), expires: q.get("expires"), token: q.get("token") }).then(() => setSt("ok"), () => setSt("bad"));
  }, [q]);
  return (
    <div className="auth-page"><div className="auth-wrap"><div className="card auth-card">
      <Head icon="envelope" title="تأكيد الإيميل" sub={st === "wait" ? "لحظة..." : st === "ok" ? "تم تأكيد إيميلك. شكراً!" : "الرابط غلط أو انتهت صلاحيته. افتح حسابك واطلب رابط جديد."} />
      <p className="auth-note"><Link to={link("/profile")}><b>حسابي</b></Link> · <Link to={link("/login")}>تسجيل الدخول</Link></p>
    </div></div></div>
  );
}
