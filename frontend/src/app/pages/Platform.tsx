import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { api, errorText } from "../lib/api";
import { useAuth } from "../lib/auth";
import { I } from "../lib/ui";
import { Msg } from "./Admin";
import { useConfirm } from "../lib/confirm";
import PlatformMail from "./PlatformMail";

const ROLE_AR: Record<string, string> = { super_admin: "سوبر أدمن", admin: "أدمن", staff: "فريق", specialist: "متخصص", customer: "عميل" };
interface Th { id: string; name_ar: string; primary: string; bg: string }
interface C { theme?: { preset?: string } | null; id: number; name: string; name_ar: string | null; slug: string; is_active: boolean; customers: number; admins: number; bookings: number; services: number }
export default function Platform() {
  const ask = useConfirm();
  const { user, ready } = useAuth();
  const [d, setD] = useState<C[] | null>(null); const [users, setUsers] = useState<{ id: number; name: string; role: string; center_name: string | null; email: string | null; phone: string | null }[]>([]);
  const [f, setF] = useState({ name: "", name_ar: "", slug: "", admin_name: "", admin_email: "", admin_phone: "", admin_password: "" }); const [e, setE] = useState(""); const [m, setM] = useState("");
  const load = useCallback(() => { api.get<C[]>("/platform/centers").then((r) => setD(r.data)).catch((x) => setE(errorText(x))); api.get("/platform/users").then((r) => setUsers(r.data.data)).catch(() => undefined); }, []);
  const [ad, setAd] = useState<number | null>(null); const [af, setAf] = useState({ name: "", email: "", phone: "", password: "" });
  const [themes, setThemes] = useState<Th[]>([]); const [adding, setAdding] = useState(false);
  useEffect(() => { if (user?.role === "super_admin") api.get<Th[]>("/platform/themes").then((r) => setThemes(r.data)).catch(() => {}); }, [user]);
  useEffect(() => { if (user?.role === "super_admin") load(); }, [user, load]);
  if (!ready) return null;
  if (user?.role !== "super_admin") return <Navigate to="/login" replace />;
  const set = (k: keyof typeof f) => (x: { target: { value: string } }) => setF({ ...f, [k]: x.target.value });
  const add = async () => { if (!(await ask({ title: "إضافة المركز؟", body: "هيتعمل مركز جديد بالبيانات دي.", confirmText: "تأكيد الإضافة" }))) return; setE(""); setM(""); try { await api.post("/platform/centers", { ...f, name_ar: f.name_ar || null, slug: f.slug || null, admin_email: f.admin_email || null, admin_phone: f.admin_phone || null }); setM("تم إنشاء المركز."); setAdding(false); setF({ name: "", name_ar: "", slug: "", admin_name: "", admin_email: "", admin_phone: "", admin_password: "" }); load(); } catch (x) { setE(errorText(x)); } };
  const del = async (c: C) => {
    if (!(await ask({ title: `حذف "${c.name_ar || c.name}" نهائياً؟`, body: "ده هيحذف المركز بكل حجوزاته وعملائه وخدماته، ومفيش ترجيع.", confirmText: "حذف نهائي", danger: true, typeText: c.slug }))) return;
    const typed = c.slug;
    setE(""); setM("");
    try { await api.delete(`/platform/centers/${c.id}`, { data: { confirm: typed.trim() } }); setM("تم حذف المركز."); load(); } catch (x) { setE(errorText(x)); }
  };
  const pick = async (c: C, t: Th) => { setE(""); try { await api.put(`/platform/centers/${c.id}`, { theme_preset: t.id }); setM(`ثيم ${c.name_ar || c.name}: ${t.name_ar}.`); load(); } catch (x) { setE(errorText(x)); } };
  const openAdd = (c: C) => { if (ad === c.id) { setAd(null); return; } setAd(c.id); setAf({ name: user?.name || "", email: user?.email || "", phone: user?.phone || "", password: "" }); };
  const addAdmin = async (c: C) => { if (!(await ask({ title: "إضافة أدمن للمركز؟", body: "الأدمن الجديد هيقدر يدخل ويدير المركز ده.", confirmText: "تأكيد الإضافة" }))) return; setE(""); setM(""); try { await api.post(`/platform/centers/${c.id}/admins`, { name: af.name, email: af.email || null, phone: af.phone || null, password: af.password }); setM(`اتضاف أدمن في ${c.name_ar || c.name}. يدخل من صفحة دخول المركز بنفس الإيميل أو الموبايل.`); setAd(null); load(); } catch (x) { setE(errorText(x)); } };
  const toggle = async (c: C) => { if (!(await ask({ title: c.is_active ? "إيقاف المركز؟" : "تفعيل المركز؟", body: c.is_active ? "الموقع بتاعه مش هيظهر للعملاء لحد ما تفعّله تاني." : "الموقع هيظهر للعملاء.", confirmText: "تأكيد", danger: c.is_active }))) return; await api.put(`/platform/centers/${c.id}`, { is_active: !c.is_active }); load(); };
  return (
    <div className="wrap"><div className="page-h"><h1>المنصة</h1><p className="muted">المراكز والمستخدمين. للسوبر أدمن فقط.</p></div>
      <Msg ok={m} err={e} />
      <PlatformMail />
      <h2 className="pl-h">المراكز</h2>
      <div className="pl-grid">{(d || []).map((c) => { const url = `${location.origin}/c/${c.slug}`; return <article className="card pl-card" key={c.id}>
        <div className="pl-top"><h3>{c.name_ar || c.name}</h3><span className={`tag ${c.is_active ? "ok" : "danger"}`}>{c.is_active ? "شغال" : "متوقف"}</span></div>
        <a className="pl-url" dir="ltr" href={`/c/${c.slug}`} target="_blank" rel="noopener noreferrer">{url}</a>
        <div className="pl-stats"><span><b>{c.customers}</b> عميل</span><span><b>{c.bookings}</b> حجز</span><span><b>{c.services}</b> خدمة</span></div>
        <div className="pl-theme"><span className="pl-tl"><I n="palette" />الثيم</span><div className="sw-row" role="radiogroup" aria-label="الثيم">{themes.map((t) => { const on = (c.theme?.preset || "teal") === t.id; return <button key={t.id} type="button" role="radio" aria-checked={on} className={`th-sw${on ? " on" : ""}`} title={t.name_ar} aria-label={t.name_ar} onClick={() => pick(c, t)} style={{ background: t.primary, boxShadow: `inset 0 0 0 5px ${t.bg}` }}>{on ? <I n="check" /> : null}</button>; })}</div><small className="muted">{themes.find((t) => t.id === (c.theme?.preset || "teal"))?.name_ar}</small></div>
        <div className="pl-act">
          <button className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(url); setM(`اتنسخ رابط ${c.name_ar || c.name}.`); } catch { setM(url); } }}><I n="link" />نسخ الرابط</button>
          <a className="btn sm sec" href={`/c/${c.slug}`} target="_blank" rel="noopener noreferrer"><I n="arrow-up-right-from-square" />فتح</a>
          <a className="btn sm sec" href={`/c/${c.slug}/login`}><I n="user-shield" />تسجيل الدخول للمركز</a>
          <button className="btn sm sec" aria-expanded={ad === c.id} onClick={() => openAdd(c)}><I n="user-plus" />إضافة أدمن</button>
          <button className="btn sm sec" onClick={() => toggle(c)}>{c.is_active ? "إيقاف" : "تفعيل"}</button>
          <button className="btn sm ghost" onClick={() => del(c)}><I n="trash" />حذف</button></div>
        {ad === c.id ? <div className="pl-addadm"><p className="muted">أدمن جديد جوه {c.name_ar || c.name}. تقدر تحط بياناتك أنت (الإيميل أو الموبايل نفسه) عشان تدخل المركز كأدمن عادي.</p>
          {([["name", "الاسم", undefined], ["email", "الإيميل", "ltr"], ["phone", "الموبايل", "ltr"], ["password", "كلمة السر (8+ حروف كبيرة وصغيرة وأرقام)", "ltr"]] as const).map(([k, l, dir]) => <div className="fld" key={k}><label htmlFor={`aa-${c.id}-${k}`}>{l}</label><input id={`aa-${c.id}-${k}`} className="inp" type={k === "password" ? "password" : "text"} autoComplete={k === "password" ? "new-password" : "off"} dir={dir} value={af[k]} onChange={(x) => setAf({ ...af, [k]: x.target.value })} /></div>)}
          <button className="btn sm" disabled={af.name.trim().length < 2 || !(af.email.trim() || af.phone.trim()) || af.password.length < 8} onClick={() => addAdmin(c)}><I n="plus" />إضافة</button></div> : null}</article>; })}</div>
      {!adding ? <div className="pl-newbtn"><button className="btn" onClick={() => { setE(""); setM(""); setAdding(true); }}><I n="plus" />إضافة مركز</button></div> : null}
      {adding ? <section className="card pl-form"><h2 className="pl-h" style={{ marginTop: 0 }}>مركز جديد</h2>
        <div className="pl-fields">
        {([["name", "اسم المركز"], ["name_ar", "الاسم بالعربي"], ["slug", "رابط المركز (اختياري)"], ["admin_name", "اسم الأدمن"], ["admin_email", "إيميل الأدمن"], ["admin_phone", "موبايل الأدمن"], ["admin_password", "باسورد الأدمن"]] as [keyof typeof f, string][]).map(([k, l]) =>
          <div className="fld" key={k}><label htmlFor={`pf-${k}`}>{l}</label><input id={`pf-${k}`} className="inp" type={k === "admin_password" ? "password" : "text"} dir={k === "name_ar" || k === "name" || k === "admin_name" ? undefined : "ltr"} value={f[k]} onChange={set(k)} /></div>)}
        </div>
        <div className="pl-submit"><button className="btn" onClick={add}><I n="plus" />إنشاء المركز</button><button className="btn sec" onClick={() => { setAdding(false); setE(""); }}>إلغاء</button></div></section> : null}
      <h2 className="pl-h">المستخدمون</h2>
      <div className="pl-users">{users.map((u) => <div className="card pl-user" key={u.id}><div className="pl-uid"><b>{u.name}</b><span className="muted" dir="ltr">{u.email || u.phone}</span></div><div className="pl-badges"><span className="tag mute">{ROLE_AR[u.role] || u.role}</span><span className="tag mute">{u.center_name || "كل المراكز"}</span></div></div>)}</div>
    </div>
  );
}
