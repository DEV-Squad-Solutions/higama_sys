import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { api, errorText } from "../lib/api";
import { useAuth } from "../lib/auth";
import { I } from "../lib/ui";
import { Msg } from "./Admin";

interface C { id: number; name: string; name_ar: string | null; slug: string; is_active: boolean; customers: number; admins: number; bookings: number; services: number }
export default function Platform() {
  const { user, ready } = useAuth();
  const [d, setD] = useState<C[] | null>(null); const [users, setUsers] = useState<{ id: number; name: string; role: string; center_name: string | null; email: string | null; phone: string | null }[]>([]);
  const [f, setF] = useState({ name: "", name_ar: "", slug: "", admin_name: "", admin_email: "", admin_phone: "", admin_password: "" }); const [e, setE] = useState(""); const [m, setM] = useState("");
  const load = useCallback(() => { api.get<C[]>("/platform/centers").then((r) => setD(r.data)).catch((x) => setE(errorText(x))); api.get("/platform/users").then((r) => setUsers(r.data.data)).catch(() => undefined); }, []);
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
  const toggle = async (c: C) => { await api.put(`/platform/centers/${c.id}`, { is_active: !c.is_active }); load(); };
  return (
    <div className="wrap"><div className="page-h"><h1>المنصة</h1><p className="muted">المراكز والمستخدمين. للسوبر أدمن فقط.</p></div>
      <Msg ok={m} err={e} />
      <div className="bk">{(d || []).map((c) => <article className="card" key={c.id}><div className="h"><h3>{c.name_ar || c.name}</h3><span className={`tag ${c.is_active ? "ok" : "danger"}`}>{c.is_active ? "شغال" : "متوقف"}</span></div>
        <div className="meta"><span dir="ltr">/c/{c.slug}</span><span>{c.customers} عميل</span><span>{c.bookings} حجز</span><span>{c.services} خدمة</span></div>
        <div className="act"><button className="btn sm sec" onClick={() => toggle(c)}>{c.is_active ? "إيقاف" : "تفعيل"}</button><button className="btn sm ghost" onClick={() => del(c)}><I n="trash" />حذف</button></div></article>)}</div>
      <div className="card" style={{ marginTop: 16 }}><h3>مركز جديد</h3>
        {([["name", "اسم المركز"], ["name_ar", "الاسم بالعربي"], ["slug", "رابط المركز (اختياري)"], ["admin_name", "اسم الأدمن"], ["admin_email", "إيميل الأدمن"], ["admin_phone", "موبايل الأدمن"], ["admin_password", "باسورد الأدمن"]] as [keyof typeof f, string][]).map(([k, l]) =>
          <div className="fld" key={k}><label htmlFor={`pf-${k}`}>{l}</label><input id={`pf-${k}`} className="inp" type={k === "admin_password" ? "password" : "text"} dir={k === "name_ar" || k === "name" || k === "admin_name" ? undefined : "ltr"} value={f[k]} onChange={set(k)} /></div>)}
        <button className="btn" onClick={add}><I n="plus" />إنشاء المركز</button></div>
      <h3 style={{ margin: "20px 0 8px" }}>المستخدمون</h3>
      <div className="bk" style={{ paddingBottom: 90 }}>{users.map((u) => <div className="card" key={u.id} style={{ display: "flex", justifyContent: "space-between" }}><span><b>{u.name}</b><br /><span className="muted" dir="ltr" style={{ fontSize: 13 }}>{u.email || u.phone}</span></span><span className="tag mute">{u.role} · {u.center_name || "-"}</span></div>)}</div>
    </div>
  );
}
