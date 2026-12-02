import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { api, errorText } from "../lib/api";
import { useAuth } from "../lib/auth";
import { I } from "../lib/ui";
import { Msg } from "./Admin";

const ROLE_AR: Record<string, string> = { super_admin: "سوبر أدمن", admin: "أدمن", staff: "فريق", specialist: "متخصص", customer: "عميل" };
interface Th { id: string; name_ar: string; primary: string; bg: string }
interface C { theme?: { preset?: string } | null; id: number; name: string; name_ar: string | null; slug: string; is_active: boolean; customers: number; admins: number; bookings: number; services: number }
export default function Platform() {
  const { user, ready } = useAuth();
  const [d, setD] = useState<C[] | null>(null); const [users, setUsers] = useState<{ id: number; name: string; role: string; center_name: string | null; email: string | null; phone: string | null }[]>([]);
  const [f, setF] = useState({ name: "", name_ar: "", slug: "", admin_name: "", admin_email: "", admin_phone: "", admin_password: "" }); const [e, setE] = useState(""); const [m, setM] = useState("");
  const load = useCallback(() => { api.get<C[]>("/platform/centers").then((r) => setD(r.data)).catch((x) => setE(errorText(x))); api.get("/platform/users").then((r) => setUsers(r.data.data)).catch(() => undefined); }, []);
  const [themes, setThemes] = useState<Th[]>([]);
  useEffect(() => { if (user?.role === "super_admin") api.get<Th[]>("/platform/themes").then((r) => setThemes(r.data)).catch(() => {}); }, [user]);
  useEffect(() => { if (user?.role === "super_admin") load(); }, [user, load]);
  if (!ready) return null;
  if (user?.role !== "super_admin") return <Navigate to="/login" replace />;
  const set = (k: keyof typeof f) => (x: { target: { value: string } }) => setF({ ...f, [k]: x.target.value });
  const add = async () => { setE(""); setM(""); try { await api.post("/platform/centers", { ...f, name_ar: f.name_ar || null, slug: f.slug || null, admin_email: f.admin_email || null, admin_phone: f.admin_phone || null }); setM("تم إنشاء المركز."); load(); } catch (x) { setE(errorText(x)); } };
  const del = async (c: C) => {
    const typed = window.prompt(`ده هيحذف "${c.name_ar || c.name}" بكل حجوزاته وعملائه وخدماته نهائياً.\nاكتب رابط المركز (${c.slug}) للتأكيد:`);
    if (typed === null) return;
    setE(""); setM("");
    try { await api.delete(`/platform/centers/${c.id}`, { data: { confirm: typed.trim() } }); setM("تم حذف المركز."); load(); } catch (x) { setE(errorText(x)); }
  };
  const pick = async (c: C, t: Th) => { setE(""); try { await api.put(`/platform/centers/${c.id}`, { theme_preset: t.id }); setM(`ثيم ${c.name_ar || c.name}: ${t.name_ar}.`); load(); } catch (x) { setE(errorText(x)); } };
  const toggle = async (c: C) => { await api.put(`/platform/centers/${c.id}`, { is_active: !c.is_active }); load(); };
  return (
    <div className="wrap"><div className="page-h"><h1>المنصة</h1><p className="muted">المراكز والمستخدمين. للسوبر أدمن فقط.</p></div>
      <Msg ok={m} err={e} />
      <h2 className="pl-h">المراكز</h2>
      <div className="pl-grid">{(d || []).map((c) => { const url = `${location.origin}/c/${c.slug}`; return <article className="card pl-card" key={c.id}>
        <div className="pl-top"><h3>{c.name_ar || c.name}</h3><span className={`tag ${c.is_active ? "ok" : "danger"}`}>{c.is_active ? "شغال" : "متوقف"}</span></div>
        <a className="pl-url" dir="ltr" href={`/c/${c.slug}`} target="_blank" rel="noopener noreferrer">{url}</a>
        <div className="pl-stats"><span><b>{c.customers}</b> عميل</span><span><b>{c.bookings}</b> حجز</span><span><b>{c.services}</b> خدمة</span></div>
        <div className="pl-theme"><span className="pl-tl"><I n="palette" />الثيم</span><div className="sw-row" role="radiogroup" aria-label="الثيم">{themes.map((t) => { const on = (c.theme?.preset || "teal") === t.id; return <button key={t.id} type="button" role="radio" aria-checked={on} className={`th-sw${on ? " on" : ""}`} title={t.name_ar} aria-label={t.name_ar} onClick={() => pick(c, t)} style={{ background: t.primary, boxShadow: `inset 0 0 0 5px ${t.bg}` }}>{on ? <I n="check" /> : null}</button>; })}</div><small className="muted">{themes.find((t) => t.id === (c.theme?.preset || "teal"))?.name_ar}</small></div>
        <div className="pl-act">
          <button className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(url); setM(`اتنسخ رابط ${c.name_ar || c.name}.`); } catch { setM(url); } }}><I n="link" />نسخ الرابط</button>
          <a className="btn sm sec" href={`/c/${c.slug}`} target="_blank" rel="noopener noreferrer"><I n="arrow-up-right-from-square" />فتح</a>
          <button className="btn sm sec" onClick={() => toggle(c)}>{c.is_active ? "إيقاف" : "تفعيل"}</button>
          <button className="btn sm ghost" onClick={() => del(c)}><I n="trash" />حذف</button></div></article>; })}</div>
      <section className="card pl-form"><h2 className="pl-h" style={{ marginTop: 0 }}>مركز جديد</h2>
        <div className="pl-fields">
        {([["name", "اسم المركز"], ["name_ar", "الاسم بالعربي"], ["slug", "رابط المركز (اختياري)"], ["admin_name", "اسم الأدمن"], ["admin_email", "إيميل الأدمن"], ["admin_phone", "موبايل الأدمن"], ["admin_password", "باسورد الأدمن"]] as [keyof typeof f, string][]).map(([k, l]) =>
          <div className="fld" key={k}><label htmlFor={`pf-${k}`}>{l}</label><input id={`pf-${k}`} className="inp" type={k === "admin_password" ? "password" : "text"} dir={k === "name_ar" || k === "name" || k === "admin_name" ? undefined : "ltr"} value={f[k]} onChange={set(k)} /></div>)}
        </div>
        <div className="pl-submit"><button className="btn" onClick={add}><I n="plus" />إنشاء المركز</button></div></section>
      <h2 className="pl-h">المستخدمون</h2>
      <div className="pl-users">{users.map((u) => <div className="card pl-user" key={u.id}><div className="pl-uid"><b>{u.name}</b><span className="muted" dir="ltr">{u.email || u.phone}</span></div><div className="pl-badges"><span className="tag mute">{ROLE_AR[u.role] || u.role}</span><span className="tag mute">{u.center_name || "كل المراكز"}</span></div></div>)}</div>
    </div>
  );
}
