import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCenter } from "../lib/center";
import { useAuth, homeFor } from "../lib/auth";
import { errorText } from "../lib/api";
import { I } from "../lib/ui";

const Head = ({ icon, title, sub }: { icon: string; title: string; sub: string }) => (
  <div className="auth-head"><span className="auth-ic"><I n={icon} /></span><h1>{title}</h1><p className="muted">{sub}</p></div>
);

export function Login() {
  const { link } = useCenter();
  const { login } = useAuth();
  const nav = useNavigate();
  const [id, setId] = useState(""); const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (!id.trim() || !pw) { setErr("اكتب الإيميل أو رقم الموبايل والباسورد."); return; }
    setBusy(true);
    try { const u = await login(id.trim(), pw); nav(link(homeFor(u)), { replace: true }); }
    catch (x) { setErr(errorText(x) === "Invalid credentials" ? "البيانات غلط. اتأكد من الإيميل أو الموبايل والباسورد." : errorText(x)); }
    finally { setBusy(false); }
  };
  return (
    <div className="auth-page"><div className="auth-wrap"><div className="card auth-card">
      <form onSubmit={submit} noValidate>
        <Head icon="lock" title="تسجيل الدخول" sub="ادخل بحسابك. النظام بيعرف لوحده لو أنت سوبر أدمن أو أدمن أو عميل." />
        {err ? <div className="auth-err" role="alert"><I n="circle-exclamation" />{err}</div> : null}
        <div className="fld"><label htmlFor="l-id">الإيميل أو رقم الموبايل</label><input className="inp" id="l-id" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" dir="ltr" /></div>
        <div className="fld"><label htmlFor="l-pw">الباسورد</label><input className="inp" id="l-pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></div>
        <button className="btn auth-btn" type="submit" disabled={busy}><I n="right-to-bracket" />{busy ? "لحظة..." : "دخول"}</button>
        <p className="auth-note">ما عندكش حساب؟ <Link to={link("/signup")}><b>أنشئ حساب عميل</b></Link><br /><Link to={link("/")}><I n="house" /> رجوع للموقع</Link></p>
      </form>
    </div></div></div>
  );
}

export function Signup() {
  const { link } = useCenter();
  const { signup } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", phone: "", email: "", pw: "", pw2: "" });
  const [errs, setErrs] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const x: Record<string, string> = {};
    if (f.name.trim().length < 2) x.name = "اكتب اسمك.";
    if (!f.phone.trim() && !f.email.trim()) x.phone = "اكتب رقم الموبايل أو الإيميل.";
    if (f.pw.length < 8) x.pw = "الباسورد 8 حروف أو أرقام على الأقل.";
    if (f.pw !== f.pw2) x.pw2 = "الباسوردين مش متطابقين.";
    setErrs(x);
    if (Object.keys(x).length) return;
    setBusy(true);
    try { await signup({ name: f.name.trim(), phone: f.phone.trim() || undefined, email: f.email.trim() || undefined, password: f.pw }); nav(link("/bookings"), { replace: true }); }
    catch (z) { setErrs({ form: errorText(z) }); }
    finally { setBusy(false); }
  };
  const fld = (k: keyof typeof f, label: string, type = "text", extra: object = {}) => (
    <div className={`fld ${errs[k] ? "bad" : ""}`}><label htmlFor={`s-${k}`}>{label}</label><input className="inp" id={`s-${k}`} type={type} value={f[k]} onChange={set(k)} {...extra} /><div className="msg">{errs[k] ? <><I n="circle-exclamation" />{errs[k]}</> : null}</div></div>
  );
  return (
    <div className="auth-page"><div className="auth-wrap"><form className="card auth-card" onSubmit={submit} noValidate>
      <Head icon="user-plus" title="إنشاء حساب عميل" sub="سجّل عشان تحجز وتتابع حجوزاتك وتقيّم جلساتك. تقدر كمان تحجز بالاسم ورقم الموبايل من غير حساب." />
      {errs.form ? <div className="auth-err" role="alert"><I n="circle-exclamation" />{errs.form}</div> : null}
      {fld("name", "الاسم", "text", { autoComplete: "name" })}
      {fld("phone", "رقم الموبايل", "tel", { dir: "ltr", inputMode: "tel", placeholder: "01XXXXXXXXX", autoComplete: "tel" })}
      {fld("email", "الإيميل (اختياري)", "email", { dir: "ltr", autoComplete: "username" })}
      {fld("pw", "الباسورد", "password", { autoComplete: "new-password" })}
      {fld("pw2", "تأكيد الباسورد", "password", { autoComplete: "new-password" })}
      <button className="btn auth-btn" type="submit" disabled={busy}><I n="user-plus" />{busy ? "لحظة..." : "إنشاء الحساب"}</button>
      <p className="auth-note">عندك حساب؟ <Link to={link("/login")}><b>سجّل دخول</b></Link></p>
    </form></div></div>
  );
}
