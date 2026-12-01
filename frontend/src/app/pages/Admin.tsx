import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { api, errorText, type Center, type Service } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useCenter } from "../lib/center";
import { I, money, clean } from "../lib/ui";
import { fmtDate, fmtTime } from "./Booking";
import { own } from "./Public";

const TABS: [string, string, string, string | null][] = [
  ["bookings", "الحجوزات", "clipboard-list", "admin"], ["services", "الخدمات", "list", "services"], ["schedule", "المواعيد", "clock", "admin"],
  ["center", "بيانات المركز", "building", "settings"], ["works", "سابقة الأعمال", "briefcase", "works"], ["gallery", "المعرض", "images", "gallery"],
  ["staff", "الفريق", "user-shield", "admin"], ["consults", "الاستشارات", "comments", "admin"],
];
const can = (u: { role: string; perms: string[] | null }, k: string | null) => !k || (k === "admin" ? u.role === "admin" : u.role === "admin" || !!u.perms?.includes(k));

function useLoad<T>(path: string) {
  const [d, setD] = useState<T | null>(null); const [err, setErr] = useState("");
  const load = useCallback(() => { api.get<T>(path).then((r) => setD(r.data)).catch((e) => setErr(errorText(e))); }, [path]);
  useEffect(load, [load]);
  return { d, err, load };
}
export const Msg = ({ ok, err }: { ok?: string; err?: string }) => err ? <div className="notice err" role="alert"><I n="circle-exclamation" /><span>{err}</span></div> : ok ? <div className="notice ok"><I n="circle-check" /><span>{ok}</span></div> : null;
const Fld = ({ id, label, v, set, ...x }: { id: string; label: string; v: string; set: (s: string) => void } & Record<string, unknown>) =>
  <div className="fld"><label htmlFor={id}>{label}</label><input id={id} className="inp" value={v} onChange={(e) => set(e.target.value)} {...x} /></div>;

async function upload(file: File): Promise<string> {
  const fd = new FormData(); fd.append("file", file);
  return (await api.post<{ path: string }>("/admin/upload", fd)).data.path;
}

function Bookings() {
  const { d, err, load } = useLoad<{ data: { id: number; booking_ref: string; status: string; appointment_date: string; appointment_start: string; guest_name: string | null; guest_phone: string | null; user: { name: string; phone: string | null } | null; therapy_session: { name_ar: string } | null }[] }>("/bookings");
  const [e2, setE] = useState("");
  const set = async (id: number, status: string) => { try { await api.put(`/bookings/${id}`, { status }); load(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />;
  if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><Msg err={e2} />{!d.data.length ? <div className="state"><h3>مفيش حجوزات لسه</h3></div> : d.data.map((b) => (
    <article className="card bk" key={b.id}><div className="h"><h3>{b.user?.name || b.guest_name}</h3><span className="tag mute">{{ pending: "قيد المراجعة", confirmed: "مؤكد", completed: "مكتمل", cancelled: "ملغي" }[b.status]}</span></div>
      <div className="meta"><span>{clean(b.therapy_session?.name_ar)}</span><span>{fmtDate(b.appointment_date.slice(0, 10))} · {fmtTime(b.appointment_start.slice(0, 5))}</span><span dir="ltr">{b.user?.phone || b.guest_phone}</span><span dir="ltr">{b.booking_ref}</span></div>
      <div className="act">{b.status === "pending" ? <button className="btn sm" onClick={() => set(b.id, "confirmed")}>تأكيد</button> : null}{b.status === "confirmed" ? <button className="btn sm" onClick={() => set(b.id, "completed")}>تمت الجلسة</button> : null}
        {["pending", "confirmed"].includes(b.status) ? <button className="btn sm ghost" onClick={() => set(b.id, "cancelled")}>إلغاء</button> : null}</div></article>))}</div>);
}

function Services() {
  const { d, err, load } = useLoad<Service[]>("/all-sessions");
  const empty = { id: 0, name: "", name_ar: "", price: "", duration_minutes: "60", category: "", description: "" };
  const [f, setF] = useState<typeof empty | null>(null); const [m, setM] = useState(""); const [e, setE] = useState(""); const [file, setFile] = useState<File | null>(null);
  const save = async () => {
    setE(""); try {
      const image_path = file ? await upload(file) : undefined;
      const body = { name: f!.name_ar, name_ar: f!.name_ar, price: Number(f!.price), duration_minutes: Number(f!.duration_minutes), category: f!.category || null, description: f!.description || null, ...(image_path ? { image_path } : {}) };
      await (f!.id ? api.put(`/sessions/${f!.id}`, body) : api.post("/sessions", body)); setM("تم الحفظ."); setF(null); setFile(null); load();
    } catch (x) { setE(errorText(x)); }
  };
  const del = async (s: Service) => { if (!window.confirm(`حذف "${clean(s.name_ar)}"؟`)) return; try { await api.delete(`/sessions/${s.id}`); load(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  if (f) return (<div className="card"><Msg err={e} /><Fld id="s-n" label="اسم الخدمة" v={f.name_ar} set={(v) => setF({ ...f, name_ar: v })} /><Fld id="s-p" label="السعر (ج.م)" v={String(f.price)} set={(v) => setF({ ...f, price: v })} inputMode="numeric" dir="ltr" />
    <Fld id="s-d" label="المدة بالدقايق" v={String(f.duration_minutes)} set={(v) => setF({ ...f, duration_minutes: v })} inputMode="numeric" dir="ltr" /><Fld id="s-c" label="التصنيف (cupping / massage / recovery)" v={f.category || ""} set={(v) => setF({ ...f, category: v })} dir="ltr" />
    <div className="fld"><label htmlFor="s-t">الوصف</label><textarea id="s-t" className="inp" value={f.description || ""} onChange={(x) => setF({ ...f, description: x.target.value })} /></div>
    <div className="fld"><label htmlFor="s-i">صورة (اختياري)</label><input id="s-i" type="file" accept="image/*" onChange={(x) => setFile(x.target.files?.[0] || null)} /></div>
    <div className="row"><button className="btn" onClick={save}>حفظ</button><button className="btn ghost" onClick={() => setF(null)}>رجوع</button></div></div>);
  return (<div className="bk"><Msg ok={m} err={e} /><button className="btn" onClick={() => { setM(""); setF(empty); }}><I n="plus" />خدمة جديدة</button>
    {d.map((s) => <article className="card" key={s.id} style={{ display: "flex", gap: 12, alignItems: "center" }}>{own(s.image_url || s.icon_url) ? <img className="simg" src={own(s.image_url || s.icon_url)!} width={48} height={48} alt="" /> : null}
      <div style={{ flex: 1 }}><b>{clean(s.name_ar)}</b><div className="muted" style={{ fontSize: 14 }}>{money(s.price)} · {s.duration_minutes} د</div></div>
      <button className="btn sm sec" onClick={() => setF({ id: s.id, name: s.name, name_ar: s.name_ar, price: String(s.price), duration_minutes: String(s.duration_minutes), category: s.category || "", description: s.description || "" })}>تعديل</button>
      <button className="btn sm ghost" onClick={() => del(s)} aria-label="حذف"><I n="trash" /></button></article>)}</div>);
}

function Schedule() {
  const { d, err } = useLoad<{ day_of_week: number; start_time: string; end_time: string; slot_duration: number; is_active: boolean }[]>("/admin/work-schedule");
  type Row = NonNullable<typeof d>[number];
  const N = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const [full, setFull] = useState<Row[]>([]); const [m, setM] = useState(""); const [e, setE] = useState("");
  useEffect(() => { if (d) setFull(N.map((_, i) => d.find((r) => r.day_of_week === i) || { day_of_week: i, start_time: "12:00:00", end_time: "22:00:00", slot_duration: 60, is_active: false })); }, [d]);
  const up = (i: number, p: Partial<Row>) => setFull((cur) => cur.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const save = async () => { setE(""); setM(""); try { await api.put("/admin/work-schedule", { schedules: full.map((r) => ({ ...r, start_time: r.start_time.slice(0, 5), end_time: r.end_time.slice(0, 5) })) }); setM("تم حفظ المواعيد."); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><Msg ok={m} err={e} />{full.map((r, i) => <div className="card" key={i} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, alignItems: "center" }}>
    <b>{N[i]}</b><button className="sw" style={{ width: "auto" }} role="switch" aria-checked={r.is_active} onClick={() => up(i, { is_active: !r.is_active })}><span>{r.is_active ? "شغال" : "إجازة"}</span><span className="knob" /></button>
    {r.is_active ? <div className="row" style={{ gridColumn: "1/-1" }}><input className="inp" type="time" dir="ltr" value={r.start_time.slice(0, 5)} onChange={(x) => up(i, { start_time: x.target.value })} /><input className="inp" type="time" dir="ltr" value={r.end_time.slice(0, 5)} onChange={(x) => up(i, { end_time: x.target.value })} />
      <input className="inp" inputMode="numeric" dir="ltr" style={{ width: 80 }} value={r.slot_duration} onChange={(x) => up(i, { slot_duration: Number(x.target.value) || 60 })} aria-label="مدة الموعد" /></div> : null}</div>)}
    <button className="btn" onClick={save}>حفظ المواعيد</button></div>);
}

function CenterForm() {
  const { d, err } = useLoad<Center>("/admin/center");
  const [f, setF] = useState<Record<string, string>>({}); const [m, setM] = useState(""); const [e, setE] = useState(""); const [color, setColor] = useState("#0B7A83");
  useEffect(() => { if (d) { setF({ name: d.name || "", name_ar: d.name_ar || "", tagline: d.tagline || "", description: d.description || "", phone: d.phone || "", whatsapp: d.whatsapp || "", email: d.email || "", address: d.address || "", city: d.city || "", map_url: d.map_url || "" }); setColor(d.theme?.color || "#0B7A83"); } }, [d]);
  const save = async () => { setE(""); setM(""); try { const b: Record<string, unknown> = {}; Object.entries(f).forEach(([k, v]) => { b[k] = v === "" && k !== "name" ? null : v; }); b.theme = { ...(d?.theme || {}), color }; await api.put("/admin/center", b); setM("تم الحفظ."); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  const t = (k: string, label: string, x: object = {}) => <Fld key={k} id={`c-${k}`} label={label} v={f[k] || ""} set={(v) => setF({ ...f, [k]: v })} {...x} />;
  return (<div className="card"><Msg ok={m} err={e} />{t("name", "اسم المركز (EN)", { dir: "ltr" })}{t("name_ar", "اسم المركز (عربي)")}{t("tagline", "شعار قصير")}
    <div className="fld"><label htmlFor="c-d">نبذة عن المركز</label><textarea id="c-d" className="inp" value={f.description || ""} onChange={(x) => setF({ ...f, description: x.target.value })} /></div>
    {t("phone", "التليفون", { dir: "ltr" })}{t("whatsapp", "واتساب", { dir: "ltr" })}{t("email", "الإيميل", { dir: "ltr" })}{t("city", "المدينة")}{t("address", "العنوان")}{t("map_url", "رابط الخريطة", { dir: "ltr" })}
    <div className="fld"><label htmlFor="c-col">لون المركز</label><input id="c-col" type="color" value={color} onChange={(x) => setColor(x.target.value)} /></div>
    <button className="btn" onClick={save}>حفظ</button></div>);
}

function Works() {
  const { d, err, load } = useLoad<{ id: number; title: string; client: string | null; image_url: string | null; is_published: boolean }[]>("/admin/works");
  const [t, setT] = useState(""); const [file, setFile] = useState<File | null>(null); const [e, setE] = useState("");
  const add = async () => { setE(""); try { await api.post("/admin/works", { title: t, image_path: file ? await upload(file) : null, is_published: true }); setT(""); setFile(null); load(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><div className="card"><Msg err={e} /><Fld id="w-t" label="عنوان العمل" v={t} set={setT} /><div className="fld"><input type="file" accept="image/*" onChange={(x) => setFile(x.target.files?.[0] || null)} aria-label="صورة" /></div><button className="btn" disabled={t.trim().length < 2} onClick={add}><I n="plus" />إضافة</button></div>
    {d.map((w) => <article className="card" key={w.id} style={{ display: "flex", gap: 12, alignItems: "center" }}>{own(w.image_url) ? <img className="simg" src={own(w.image_url)!} width={48} height={48} alt="" /> : null}<b style={{ flex: 1 }}>{w.title}</b>
      <button className="btn sm ghost" aria-label="حذف" onClick={async () => { if (window.confirm("حذف العمل؟")) { await api.delete(`/admin/works/${w.id}`); load(); } }}><I n="trash" /></button></article>)}</div>);
}

function Gallery() {
  const { d, err, load } = useLoad<{ id: number; type: string; caption: string | null; image_url: string | null; poster_url: string | null }[]>("/admin/gallery");
  const [cap, setCap] = useState(""); const [file, setFile] = useState<File | null>(null); const [e, setE] = useState("");
  const add = async () => { setE(""); try { await api.post("/admin/gallery", { type: "one", image_path: await upload(file!), caption: cap || null, is_published: true }); setCap(""); setFile(null); load(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><div className="card"><Msg err={e} /><Fld id="g-c" label="وصف الصورة" v={cap} set={setCap} /><div className="fld"><input type="file" accept="image/*" onChange={(x) => setFile(x.target.files?.[0] || null)} aria-label="صورة" /></div><button className="btn" disabled={!file} onClick={add}><I n="plus" />إضافة صورة</button></div>
    {d.map((g) => <article className="card" key={g.id} style={{ display: "flex", gap: 12, alignItems: "center" }}>{own(g.image_url || g.poster_url) ? <img className="simg" src={own(g.image_url || g.poster_url)!} width={48} height={48} alt="" /> : null}<b style={{ flex: 1 }}>{g.caption || "بدون وصف"}</b>
      <button className="btn sm ghost" aria-label="حذف" onClick={async () => { if (window.confirm("حذف الصورة؟")) { await api.delete(`/admin/gallery/${g.id}`); load(); } }}><I n="trash" /></button></article>)}</div>);
}

const PERMS: [string, string][] = [["services", "الخدمات"], ["works", "الأعمال"], ["gallery", "المعرض"], ["settings", "بيانات المركز"], ["users", "المستخدمين"]];
function Staff() {
  const { d, err, load } = useLoad<{ id: number; name: string; email: string | null; phone: string | null; perms: string[] }[]>("/admin/staff");
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "" }); const [perms, setPerms] = useState<string[]>([]); const [e, setE] = useState(""); const [m, setM] = useState("");
  const add = async () => { setE(""); setM(""); try { await api.post("/admin/staff", { name: f.name, email: f.email || null, phone: f.phone || null, password: f.password, perms }); setF({ name: "", email: "", phone: "", password: "" }); setPerms([]); setM("تمت إضافة العضو."); load(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><div className="card"><Msg ok={m} err={e} /><Fld id="t-n" label="الاسم" v={f.name} set={(v) => setF({ ...f, name: v })} /><Fld id="t-e" label="الإيميل" v={f.email} set={(v) => setF({ ...f, email: v })} dir="ltr" /><Fld id="t-p" label="الموبايل" v={f.phone} set={(v) => setF({ ...f, phone: v })} dir="ltr" />
    <Fld id="t-w" label="الباسورد (8+ حروف كبيرة وصغيرة وأرقام)" v={f.password} set={(v) => setF({ ...f, password: v })} dir="ltr" type="password" />
    <div className="fld"><span className="flbl">الصلاحيات</span><div className="chips">{PERMS.map(([k, l]) => <button key={k} type="button" className="cb" aria-pressed={perms.includes(k)} onClick={() => setPerms(perms.includes(k) ? perms.filter((x) => x !== k) : [...perms, k])}>{l}</button>)}</div></div>
    <button className="btn" disabled={!perms.length} onClick={add}><I n="user-plus" />إضافة عضو</button></div>
    {d.map((s) => <article className="card" key={s.id}><b>{s.name}</b><div className="muted" style={{ fontSize: 14 }} dir="ltr">{s.email || s.phone}</div><div className="chips" style={{ marginTop: 6 }}>{s.perms.map((p) => <span className="tag mute" key={p}>{PERMS.find((x) => x[0] === p)?.[1] || p}</span>)}</div></article>)}</div>);
}

function Consults() {
  const { d, err, load } = useLoad<{ id: number; name: string; phone: string | null; message: string | null; type: string; doctor_reply: string | null }[]>("/consultations");
  const [r, setR] = useState<Record<number, string>>({});
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk">{!d.length ? <div className="state"><h3>مفيش استشارات</h3></div> : d.map((c) => <article className="card" key={c.id}><b>{c.name}</b> <span className="tag mute">{c.type}</span><p>{c.message}</p>
    {c.doctor_reply ? <div className="notice ok">{c.doctor_reply}</div> : <><textarea className="inp" placeholder="الرد" value={r[c.id] || ""} onChange={(x) => setR({ ...r, [c.id]: x.target.value })} /><button className="btn sm" disabled={!r[c.id]} onClick={async () => { await api.put(`/consultations/${c.id}`, { doctor_reply: r[c.id] }); load(); }}>إرسال الرد</button></>}</article>)}</div>);
}

const VIEW: Record<string, () => ReactNode> = { bookings: Bookings, services: Services, schedule: Schedule, center: CenterForm, works: Works, gallery: Gallery, staff: Staff, consults: Consults };

export default function Admin() {
  const { user, ready } = useAuth();
  const { link } = useCenter();
  const { tab } = useParams();
  if (!ready) return null;
  if (!user || !(user.role === "admin" || user.role === "staff")) return <Navigate to={link("/login")} replace />;
  const mine = TABS.filter((t) => can(user, t[3]));
  const cur = mine.find((t) => t[0] === tab) || mine[0];
  const View = VIEW[cur[0]];
  return (
    <div className="wrap"><div className="page-h"><h1>لوحة الإدارة</h1></div>
      <nav className="atabs" aria-label="أقسام الإدارة">{mine.map((t) => <Link key={t[0]} to={link(`/admin/${t[0]}`)} aria-selected={cur[0] === t[0]}><I n={t[2]} />{t[1]}</Link>)}</nav>
      <div style={{ marginTop: 12, paddingBottom: 90 }}><View /></div></div>
  );
}
