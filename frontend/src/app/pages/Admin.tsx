import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { api, errorText, getCenterSlug, type Center, type Service } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useCenter } from "../lib/center";
import { I, money, clean } from "../lib/ui";
import { fmtDate, fmtTime } from "./Booking";
import { own } from "./Public";
import { type Instr, type InsSection } from "../lib/instructions";

const TABS: [string, string, string, string | null][] = [
  ["bookings", "الحجوزات", "clipboard-list", "bookings"], ["services", "الخدمات", "list", "services"], ["schedule", "المواعيد", "clock", "admin"],
  ["center", "بيانات المركز", "building", "settings"], ["instructions", "التعليمات", "clipboard-list", "settings"], ["works", "سابقة الأعمال", "briefcase", "works"], ["gallery", "المعرض", "images", "gallery"],
  ["mybookings", "حجوزاتي كدكتور", "user-doctor", "dual"], ["myhours", "مواعيدي", "calendar-days", "specialist"], ["specialists", "المتخصصين", "user-doctor", "admin"], ["payments", "الدفع", "credit-card", "admin"], ["staff", "الفريق", "user-shield", "admin"], ["consults", "الاستشارات", "comments", "admin"],
];
const can = (u: { role: string; perms: string[] | null; is_specialist?: boolean }, k: string | null) => !k || (k === "dual" ? (u.role === "admin" || u.role === "super_admin") && !!u.is_specialist : k === "specialist" ? u.role === "specialist" || !!u.is_specialist : k === "bookings" ? u.role === "admin" || u.role === "super_admin" || u.role === "specialist" : k === "admin" ? u.role === "admin" || u.role === "super_admin" : u.role === "admin" || u.role === "super_admin" || !!u.perms?.includes(k));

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

function Bookings({ mine = false }: { mine?: boolean } = {}) {
  const { user } = useAuth();
  const [scope, setScope] = useState(user?.role === "specialist" || mine ? "today" : "");
  const { d, err, load } = useLoad<{ data: { id: number; booking_ref: string; status: string; appointment_date: string; appointment_start: string; guest_name: string | null; guest_phone: string | null; specialist?: { name: string } | null; payment_status?: string; payment_channel?: string | null; payment_amount?: string | null; refund_status?: string; refund_amount?: string | null; user: { name: string; phone: string | null } | null; therapy_session: { name_ar: string } | null }[] }>(`/bookings?${[scope ? `scope=${scope}` : "", mine ? "mine=1" : ""].filter(Boolean).join("&")}`);
  const [e2, setE] = useState("");
  const set = async (id: number, status: string) => { try { await api.put(`/bookings/${id}`, { status }); load(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />;
  if (!d) return <div className="card sk" style={{ height: 160 }} />;
  const SC: [string, string][] = [["today", "النهارده"], ["upcoming", "القادمة"], ["past", "السابقة"], ["", "الكل"]];
  return (<div className="bk"><div className="pills" role="tablist" aria-label="عرض الحجوزات">{SC.map(([k, l]) => <button key={k} className={`pill-b ${scope === k ? "on" : ""}`} aria-selected={scope === k} onClick={() => setScope(k)}>{l}</button>)}</div><Msg err={e2} />{!d.data.length ? <div className="state"><h3>{scope === "today" ? "مفيش حجوزات النهارده" : scope === "upcoming" ? "مفيش حجوزات قادمة" : "مفيش حجوزات لسه"}</h3></div> : d.data.map((b) => (
    <article className="card bk" key={b.id}><div className="h"><h3>{b.user?.name || b.guest_name}</h3><span className="tag mute">{{ pending: "قيد المراجعة", confirmed: "مؤكد", completed: "مكتمل", cancelled: "ملغي" }[b.status]}</span></div>
      <div className="meta"><span>{clean(b.therapy_session?.name_ar)}</span><span>{fmtDate(b.appointment_date.slice(0, 10))} · {fmtTime(b.appointment_start.slice(0, 5))}</span><span dir="ltr">{b.user?.phone || b.guest_phone}</span>{b.specialist ? <span>{b.specialist.name}</span> : null}<span dir="ltr">{b.booking_ref}</span></div>
      {b.payment_status === "paid" ? <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}><I n="circle-check" /> مدفوع أونلاين ({{ card: "كارت", wallet: "محفظة", instapay: "إنستا باي" }[b.payment_channel || ""] || ""}) · {money(Number(b.payment_amount))}</p> : b.payment_status === "pending" ? <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>في انتظار الدفع الأونلاين</p> : null}
      {b.refund_status === "due" ? <div className="notice err" style={{ marginTop: 8 }}><I n="circle-exclamation" /><span>استرداد مستحق للعميل: {money(Number(b.refund_amount))} <button className="btn sm" onClick={async () => { try { await api.post(`/admin/bookings/${b.id}/refund-done`); load(); } catch (x) { setE(errorText(x)); } }}>تم الاسترداد</button></span></div> : b.refund_status === "refunded" ? <p className="muted" style={{ fontSize: 14 }}>تم استرداد {money(Number(b.refund_amount))}</p> : null}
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
  const { d, err } = useLoad<{ day_of_week: number; start_time: string; end_time: string; slot_duration: number; is_active: boolean; audience?: "all" | "men" | "women" }[]>("/admin/work-schedule");
  type Row = NonNullable<typeof d>[number];
  const N = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const [full, setFull] = useState<Row[]>([]); const [m, setM] = useState(""); const [e, setE] = useState("");
  useEffect(() => { if (d) setFull(N.map((_, i) => d.find((r) => r.day_of_week === i) || { day_of_week: i, start_time: "12:00:00", end_time: "22:00:00", slot_duration: 60, is_active: false, audience: "all" as const })); }, [d]);
  const up = (i: number, p: Partial<Row>) => setFull((cur) => cur.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const save = async () => { setE(""); setM(""); try { await api.put("/admin/work-schedule", { schedules: full.map((r) => ({ ...r, start_time: r.start_time.slice(0, 5), end_time: r.end_time.slice(0, 5), audience: r.audience || "all" })) }); setM("تم حفظ المواعيد."); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><Msg ok={m} err={e} />{full.map((r, i) => <div className="card" key={i} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, alignItems: "center" }}>
    <b>{N[i]}</b><button className="sw" style={{ width: "auto" }} role="switch" aria-checked={r.is_active} onClick={() => up(i, { is_active: !r.is_active })}><span>{r.is_active ? "شغال" : "إجازة"}</span><span className="knob" /></button>
    {r.is_active ? <div className="row" style={{ gridColumn: "1/-1" }}><input className="inp" type="time" dir="ltr" value={r.start_time.slice(0, 5)} onChange={(x) => up(i, { start_time: x.target.value })} /><input className="inp" type="time" dir="ltr" value={r.end_time.slice(0, 5)} onChange={(x) => up(i, { end_time: x.target.value })} />
      <input className="inp" inputMode="numeric" dir="ltr" style={{ width: 80 }} value={r.slot_duration} onChange={(x) => up(i, { slot_duration: Number(x.target.value) || 60 })} aria-label="مدة الموعد" /></div> : null}
    {r.is_active ? <div className="aud" style={{ gridColumn: "1/-1" }}><span className="flbl">اليوم ده لمين؟</span>
      <div className="seg" role="radiogroup" aria-label={`اليوم ده لمين: ${N[i]}`}>{([["all", "للجميع"], ["men", "رجال فقط"], ["women", "سيدات فقط"]] as const).map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={(r.audience || "all") === v} onClick={() => up(i, { audience: v })}>{l}</button>)}</div></div> : null}</div>)}
    <button className="btn" onClick={save}>حفظ المواعيد</button></div>);
}

function CenterForm() {
  const { d, err } = useLoad<Center>("/admin/center");
  const [f, setF] = useState<Record<string, string>>({}); const [m, setM] = useState(""); const [e, setE] = useState(""); const [color, setColor] = useState("#0B7A83"); const [hero, setHero] = useState<string | null>(null); const [heroUrl, setHeroUrl] = useState<string | null>(null);
  useEffect(() => { if (d) { setHero((d.content?.hero_image as string) || null); setHeroUrl((d.content?.hero_image_url as string) || null); setF({ name: d.name || "", name_ar: d.name_ar || "", tagline: d.tagline || "", description: d.description || "", phone: d.phone || "", whatsapp: d.whatsapp || "", email: d.email || "", address: d.address || "", city: d.city || "", map_url: d.map_url || "" }); setColor(d.theme?.color || "#0B7A83"); } }, [d]);
  const save = async () => { setE(""); setM(""); try { const b: Record<string, unknown> = {}; Object.entries(f).forEach(([k, v]) => { b[k] = v === "" && k !== "name" ? null : v; }); b.theme = { ...(d?.theme || {}), color }; b.content = { ...(d?.content || {}), hero_image: hero }; await api.put("/admin/center", b); setM("تم الحفظ."); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  const t = (k: string, label: string, x: object = {}) => <Fld key={k} id={`c-${k}`} label={label} v={f[k] || ""} set={(v) => setF({ ...f, [k]: v })} {...x} />;
  return (<div className="card"><Msg ok={m} err={e} />{t("name", "اسم المركز (EN)", { dir: "ltr" })}{t("name_ar", "اسم المركز (عربي)")}{t("tagline", "شعار قصير")}
    <div className="fld"><label htmlFor="c-d">نبذة عن المركز</label><textarea id="c-d" className="inp" value={f.description || ""} onChange={(x) => setF({ ...f, description: x.target.value })} /></div>
    {t("phone", "التليفون", { dir: "ltr" })}{t("whatsapp", "واتساب", { dir: "ltr" })}{t("email", "الإيميل", { dir: "ltr" })}{t("city", "المدينة")}{t("address", "العنوان")}{t("map_url", "رابط الخريطة", { dir: "ltr" })}
    <div className="fld"><span className="flbl">صورة الصفحة الرئيسية (بنفس الشكل والستايل)</span>
      {own(heroUrl) ? <span className="hero-prev"><img src={own(heroUrl)!} alt="" /></span> : <p className="muted" style={{ fontSize: 14 }}>مفيش صورة. بتظهر الصورة الافتراضية.</p>}
      <input type="file" accept="image/*" aria-label="صورة الصفحة الرئيسية" onChange={async (x) => { const fl = x.target.files?.[0]; if (!fl) return; setE(""); try { const r = await api.post<{ path: string; url: string }>("/admin/upload", (() => { const fd = new FormData(); fd.append("file", fl); return fd; })()); setHero(r.data.path); setHeroUrl(r.data.url); setM("اضغط حفظ عشان الصورة تظهر."); } catch (er) { setE(errorText(er)); } }} />
      {hero ? <button type="button" className="btn sm ghost" onClick={() => { setHero(null); setHeroUrl(null); setM("اضغط حفظ."); }}><I n="trash" />إزالة الصورة</button> : null}</div>
    <div className="fld"><label htmlFor="c-col">لون المركز</label><input id="c-col" type="color" value={color} onChange={(x) => setColor(x.target.value)} /></div>
    <button className="btn" onClick={save}>حفظ</button></div>);
}

/** The center's client instructions: sections > groups > items, plain text. Shown on the booking confirmation page and in the client dashboard. */
function InstructionsEditor() {
  const { d, err } = useLoad<Center>("/admin/center");
  const [ins, setIns] = useState<Instr>({ sections: [] }); const [m, setM] = useState(""); const [e, setE] = useState("");
  useEffect(() => { if (d) setIns((d.content?.instructions as Instr | undefined) || { sections: [] }); }, [d]);
  const sec = (i: number, p: Partial<InsSection>) => setIns((c) => ({ ...c, sections: c.sections.map((s, j) => (j === i ? { ...s, ...p } : s)) }));
  const grp = (i: number, g: number, p: Record<string, unknown>) => sec(i, { groups: ins.sections[i].groups.map((x, y) => (y === g ? { ...x, ...p } : x)) });
  const item = (i: number, g: number, k: number, p: Record<string, unknown>) => grp(i, g, { items: ins.sections[i].groups[g].items.map((x, y) => (y === k ? { ...x, ...p } : x)) });
  const save = async () => {
    setE(""); setM("");
    const clean = { ...ins, sections: ins.sections.map((s) => ({ ...s, groups: s.groups.map((g) => ({ ...g, items: g.items.filter((x) => x.text.trim()).map((x) => ({ text: x.text.trim(), ...(x.notes?.filter((n) => n.trim()).length ? { notes: x.notes.filter((n) => n.trim()) } : {}) })) })).filter((g) => g.items.length) })) };
    try { const c = { ...(d?.content || {}) }; delete c.hero_image_url; await api.put("/admin/center", { content: { ...c, instructions: clean } }); setIns(clean); setM("تم حفظ التعليمات. بتظهر للعميل في صفحة تأكيد الحجز وفي حجوزاتي."); } catch (x) { setE(errorText(x)); }
  };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><Msg ok={m} err={e} />
    <p className="muted" style={{ margin: 0, fontSize: 14 }}>التعليمات بتظهر للعميل بعد الحجز وفي صفحة حجوزاتي. القسم اللي له "كلمة الخدمة" (مثل: حجامة) بيتفتح لوحده لو الخدمة المحجوزة فيها الكلمة دي.</p>
    {ins.sections.map((s, i) => (<div className="card ins-ed" key={i}>
      <Fld id={`i-t${i}`} label="عنوان القسم" v={s.title} set={(v) => sec(i, { title: v })} />
      <Fld id={`i-s${i}`} label="سطر فرعي (اختياري)" v={s.subtitle || ""} set={(v) => sec(i, { subtitle: v })} />
      <Fld id={`i-m${i}`} label="كلمة الخدمة (اختياري)" v={s.match || ""} set={(v) => sec(i, { match: v || null })} />
      {s.groups.map((g, gi) => (<div className="ins-ed-g" key={gi}>
        <Fld id={`i-g${i}-${gi}`} label="عنوان المجموعة (مثل: قبل الجلسة)" v={g.title || ""} set={(v) => grp(i, gi, { title: v })} />
        {g.items.map((it, k) => (<div className="ins-ed-i" key={k}>
          <div className="fld"><label htmlFor={`i-x${i}-${gi}-${k}`}>البند {k + 1}</label><textarea id={`i-x${i}-${gi}-${k}`} className="inp" value={it.text} maxLength={700} onChange={(x) => item(i, gi, k, { text: x.target.value })} /></div>
          <div className="fld"><label htmlFor={`i-n${i}-${gi}-${k}`}>ملاحظات تحت البند (سطر لكل ملاحظة، اختياري)</label><textarea id={`i-n${i}-${gi}-${k}`} className="inp" value={(it.notes || []).join("\n")} onChange={(x) => item(i, gi, k, { notes: x.target.value.split("\n") })} /></div>
          <button type="button" className="btn sm ghost" onClick={() => grp(i, gi, { items: g.items.filter((_, y) => y !== k) })}><I n="trash" />حذف البند</button></div>))}
        <div className="row"><button type="button" className="btn sm sec" onClick={() => grp(i, gi, { items: [...g.items, { text: "" }] })}><I n="plus" />بند جديد</button>
          <button type="button" className="btn sm ghost" onClick={() => sec(i, { groups: s.groups.filter((_, y) => y !== gi) })}><I n="trash" />حذف المجموعة</button></div></div>))}
      <div className="row"><button type="button" className="btn sm sec" onClick={() => sec(i, { groups: [...s.groups, { title: "", items: [{ text: "" }] }] })}><I n="plus" />مجموعة جديدة</button>
        <button type="button" className="btn sm ghost" onClick={() => { if (window.confirm("حذف القسم كله؟")) setIns({ ...ins, sections: ins.sections.filter((_, y) => y !== i) }); }}><I n="trash" />حذف القسم</button></div></div>))}
    <button type="button" className="btn sec" onClick={() => setIns({ ...ins, sections: [...ins.sections, { title: "", groups: [{ title: "", items: [{ text: "" }] }] }] })}><I n="plus" />قسم جديد</button>
    <div className="card"><div className="fld"><label htmlFor="i-notice">رسالة اعتذار / ختام (اختياري)</label><textarea id="i-notice" className="inp" value={ins.notice || ""} maxLength={500} onChange={(x) => setIns({ ...ins, notice: x.target.value })} /></div>
      <div className="fld"><label htmlFor="i-foot">ملاحظة بعد الجلسة (اختياري)</label><textarea id="i-foot" className="inp" value={ins.footer || ""} maxLength={600} onChange={(x) => setIns({ ...ins, footer: x.target.value })} /></div></div>
    <button className="btn" onClick={save}>حفظ التعليمات</button></div>);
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

interface Spec { id: number; name: string; title: string | null; bio: string | null; photo_url: string | null; is_active: boolean; hours: Record<string, { start: string; end: string }> | null; has_login?: boolean }
const DAYN = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
function Hours({ sp, done }: { sp: Spec; done: () => void }) {
  const [h, setH] = useState<Record<string, { start: string; end: string }>>(sp.hours || {}); const [e, setE] = useState("");
  const save = async () => { setE(""); try { await api.put(`/admin/specialists/${sp.id}`, { hours: h }); done(); } catch (x) { setE(errorText(x)); } };
  return (<div style={{ width: "100%" }}><Msg err={e} />
    <p className="muted" style={{ fontSize: 14, margin: "4px 0" }}>العميل مش بيقدر يحجز مع المتخصص غير في الأيام والساعات اللي تحددها هنا (جوه مواعيد المركز).</p>
    {DAYN.map((n, i) => { const v = h[String(i)]; return (<div key={i} style={{ display: "flex", gap: 8, alignItems: "center", margin: "6px 0" }}>
      <label style={{ width: 84, display: "flex", gap: 6, flex: "none" }}><input type="checkbox" checked={!!v} onChange={(x) => { const c = { ...h }; if (x.target.checked) c[String(i)] = { start: "10:00", end: "18:00" }; else delete c[String(i)]; setH(c); }} />{n}</label>
      {v ? <><input type="time" className="inp" style={{ width: 112, minWidth: 0, padding: "8px 6px" }} aria-label={`من ${n}`} value={v.start} onChange={(x) => setH({ ...h, [i]: { ...v, start: x.target.value } })} /><input type="time" className="inp" style={{ width: 112, minWidth: 0, padding: "8px 6px" }} aria-label={`إلى ${n}`} value={v.end} onChange={(x) => setH({ ...h, [i]: { ...v, end: x.target.value } })} /></> : <span className="muted">إجازة</span>}</div>); })}
    <button className="btn sm" onClick={save}>حفظ المواعيد</button></div>);
}
function Account({ sp, done }: { sp: Spec; done: () => void }) {
  const { user } = useAuth();
  const [id, setId] = useState(""); const [pw, setPw] = useState(""); const [e, setE] = useState("");
  const save = async () => { setE(""); try { await api.post(`/admin/specialists/${sp.id}/account`, { ...(id.includes("@") ? { email: id.trim() } : { phone: id.trim() }), password: pw }); done(); } catch (x) { setE(errorText(x)); } };
  return (<div style={{ width: "100%" }}><Msg err={e} /><p className="muted" style={{ fontSize: 14, margin: "4px 0" }}>{sp.has_login ? "له حساب دخول. اكتب بيانات جديدة لتغيير الدخول أو كلمة السر." : "حساب دخول للدكتور: يشوف الحجوزات ويضيف ويلغي زي الأدمن (من غير باقي الإعدادات)."}</p>
    <Fld id={`ac-i-${sp.id}`} label="الموبايل أو الإيميل" v={id} set={setId} maxLength={120} /><Fld id={`ac-p-${sp.id}`} label="كلمة السر (٨ حروف على الأقل، حرف كبير وصغير ورقم)" v={pw} set={setPw} maxLength={128} />
    {(user?.role === "admin" || user?.role === "super_admin") && !sp.has_login ? <button className="btn sm sec" style={{ marginInlineEnd: 8 }} onClick={async () => { try { await api.post(`/admin/specialists/${sp.id}/account`, { self: true }); done(); } catch (x) { setE(errorText(x)); } }}>أنا المتخصص (أدمن المركز)</button> : null}<button className="btn sm" disabled={id.trim().length < 5 || pw.length < 8} onClick={save}>{sp.has_login ? "تحديث الحساب" : "إنشاء الحساب"}</button></div>);
}
function Specialists() {
  const { d, err, load } = useLoad<Spec[]>("/admin/specialists");
  const [open, setOpen] = useState<number | null>(null); const [acc, setAcc] = useState<number | null>(null); const [f, setF] = useState({ name: "", title: "", bio: "" }); const [file, setFile] = useState<File | null>(null); const [e, setE] = useState("");
  const add = async () => { setE(""); try { await api.post("/admin/specialists", { name: f.name.trim(), title: f.title.trim() || null, bio: f.bio.trim() || null, photo_path: file ? await upload(file) : null }); setF({ name: "", title: "", bio: "" }); setFile(null); load(); } catch (x) { setE(errorText(x)); } };
  if (err) return <Msg err={err} />; if (!d) return <div className="card sk" style={{ height: 160 }} />;
  return (<div className="bk"><div className="card"><h2 style={{ marginTop: 0 }}>المتخصصين / الدكاترة</h2>
    <p className="muted" style={{ fontSize: 14 }}>لو أضفت أكتر من متخصص العميل بيختار واحد وقت الحجز، ولكل واحد مواعيده. لو في واحد بس بيتحدد تلقائي.</p><Msg err={e} />
    <Fld id="sp-n" label="الاسم" v={f.name} set={(v) => setF({ ...f, name: v })} maxLength={120} /><Fld id="sp-t" label="التخصص (اختياري)" v={f.title} set={(v) => setF({ ...f, title: v })} maxLength={120} />
    <Fld id="sp-b" label="نبذة (اختياري)" v={f.bio} set={(v) => setF({ ...f, bio: v })} maxLength={600} />
    <div className="fld"><input type="file" accept="image/*" onChange={(x) => setFile(x.target.files?.[0] || null)} aria-label="صورة" /></div>
    <button className="btn" disabled={f.name.trim().length < 2} onClick={add}><I n="plus" />إضافة</button></div>
    {d.map((s) => <article className="card" key={s.id} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", opacity: s.is_active ? 1 : 0.6 }}>
      {own(s.photo_url) ? <img className="simg" src={own(s.photo_url)!} width={48} height={48} alt="" /> : <span className="avatar">{s.name.slice(0, 1)}</span>}
      <span style={{ flex: 1 }}><b>{s.name}</b>{s.title ? <><br /><small className="muted">{s.title}</small></> : null}{!s.is_active ? <><br /><small className="muted">موقوف</small></> : null}{!s.hours ? <><br /><small style={{ color: "var(--danger,#b3261e)" }}>مفيش مواعيد: مش بيظهر للعملاء</small></> : null}</span>
      <button className="btn sm sec" onClick={async () => { try { await api.put(`/admin/specialists/${s.id}`, { is_active: !s.is_active }); load(); } catch (x) { setE(errorText(x)); } }}>{s.is_active ? "إيقاف" : "تفعيل"}</button>
      <button className="btn sm sec" onClick={() => setOpen(open === s.id ? null : s.id)}><I n="clock" />المواعيد</button>
      <button className="btn sm sec" onClick={() => setAcc(acc === s.id ? null : s.id)}><I n="key" />{s.has_login ? "الدخول ✓" : "حساب دخول"}</button>
      <button className="btn sm ghost" aria-label="حذف" onClick={async () => { if (window.confirm("حذف المتخصص؟")) { try { await api.delete(`/admin/specialists/${s.id}`); load(); } catch (x) { setE(errorText(x)); } } }}><I n="trash" /></button>{acc === s.id ? <Account sp={s} done={() => { setAcc(null); load(); }} /> : null}{open === s.id ? <Hours sp={s} done={() => { setOpen(null); load(); }} /> : null}</article>)}</div>);
}

interface PaySet { pay_at_center: boolean; card_enabled: boolean; wallet_enabled: boolean; instapay_enabled: boolean; mode: string; payout_note: string | null; refund_fee_percent: number; merchant_id_saved: boolean; api_key_saved: boolean; secret_key_saved: boolean; online_ready: boolean }
function Payments() {
  const { d, err, load } = useLoad<PaySet>("/admin/payments");
  const [f, setF] = useState<PaySet | null>(null); const [k, setK] = useState({ merchant_id: "", api_key: "", secret_key: "" });
  const [ok, setOk] = useState(""); const [e2, setE2] = useState("");
  useEffect(() => { if (d) setF(d); }, [d]);
  if (!f) return <Msg err={err} />;
  const tog = (key: keyof PaySet, label: string, hint?: string) => (
    <button type="button" className="sw ok" role="switch" aria-checked={!!f[key]} onClick={() => setF({ ...f, [key]: !f[key] })}><span><b>{label}</b>{hint ? <><br /><span className="muted" style={{ fontSize: 14 }}>{hint}</span></> : null}</span><span className="knob" /></button>);
  const save = async () => {
    setOk(""); setE2("");
    try { await api.put("/admin/payments", { pay_at_center: f.pay_at_center, card_enabled: f.card_enabled, wallet_enabled: f.wallet_enabled, instapay_enabled: f.instapay_enabled, mode: f.mode, payout_note: f.payout_note || null, refund_fee_percent: Number(f.refund_fee_percent) || 0, ...k }); setK({ merchant_id: "", api_key: "", secret_key: "" }); setOk("تم حفظ إعدادات الدفع."); load(); }
    catch (x) { setE2(errorText(x)); }
  };
  const saved = (b: boolean) => (b ? "محفوظ (اكتب قيمة جديدة لتغييره)" : "لسه مش مدخل");
  return (
    <div className="card"><h2 style={{ marginTop: 0 }}>طرق الدفع</h2>
      <Msg ok={ok} err={e2} />
      {tog("pay_at_center", "الدفع في المركز", "العميل يدفع وقت الجلسة.")}
      {tog("card_enabled", "كروت (فيزا / ماستركارد)")}
      {tog("wallet_enabled", "محافظ الموبايل (فودافون كاش وغيرها)")}
      {tog("instapay_enabled", "إنستا باي")}
      <h3>حساب كاشير بتاعك</h3>
      <p className="muted" style={{ fontSize: 14 }}>الفلوس بتروح مباشرة على حسابك في كاشير، والتحويل لبنكك أو كارتك بتظبطه من لوحة كاشير. المفاتيح بتتخزن مشفّرة ومش بتظهر تاني.</p>
      <Fld id="k-m" label={`Merchant ID: ${saved(f.merchant_id_saved)}`} v={k.merchant_id} set={(v) => setK({ ...k, merchant_id: v })} dir="ltr" autoComplete="off" />
      <Fld id="k-a" label={`Payment API Key: ${saved(f.api_key_saved)}`} v={k.api_key} set={(v) => setK({ ...k, api_key: v })} type="password" dir="ltr" autoComplete="new-password" />
      <Fld id="k-s" label={`Secret Key: ${saved(f.secret_key_saved)}`} v={k.secret_key} set={(v) => setK({ ...k, secret_key: v })} type="password" dir="ltr" autoComplete="new-password" />
      <div className="fld"><span className="flbl">وضع كاشير</span><div className="seg" role="radiogroup">{[["test", "تجريبي"], ["live", "حقيقي"]].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.mode === v} onClick={() => setF({ ...f, mode: v })}>{l}</button>)}</div></div>
      <Fld id="k-r" label="خصم الاسترداد لو الحجز المدفوع اتلغى (%)" v={String(f.refund_fee_percent)} set={(v) => setF({ ...f, refund_fee_percent: Math.min(100, Math.max(0, Number(v.replace(/\D/g, "")) || 0)) })} inputMode="numeric" dir="ltr" />
      <Fld id="k-n" label="ملاحظة عن مكان استلام الفلوس (للعرض فقط)" v={f.payout_note || ""} set={(v) => setF({ ...f, payout_note: v })} maxLength={500} />
      <p className="muted" style={{ fontSize: 14 }}>رابط الإشعارات (Webhook) اللي تحطه في لوحة كاشير: <b dir="ltr">{location.origin}/v2/api/payments/kashier/webhook</b></p>
      <button className="btn" onClick={save}><I n="check" /> حفظ</button></div>
  );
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


const DOW_ORDER = [6, 0, 1, 2, 3, 4, 5];
function MyHours() {
  const { d, err, load } = useLoad<{ name: string; hours: Record<string, { start: string; end: string }> | null; days_off: string[]; today_count: number; upcoming_count: number }>("/specialist/me");
  const [h, setH] = useState<Record<string, { on: boolean; start: string; end: string }> | null>(null);
  const [off, setOff] = useState<string[]>([]); const [nd, setNd] = useState(""); const [m, setM] = useState(""); const [e, setE] = useState("");
  useEffect(() => { if (!d) return; const x: Record<string, { on: boolean; start: string; end: string }> = {}; for (let i = 0; i < 7; i++) { const v = d.hours?.[String(i)]; x[String(i)] = { on: !!v, start: v?.start || "10:00", end: v?.end || "18:00" }; } setH(x); setOff(d.days_off || []); }, [d]);
  if (err) return <Msg err={err} />;
  if (!d || !h) return <div className="card sk" style={{ height: 160 }} />;
  const save = async () => {
    setM(""); setE("");
    const hours: Record<string, { start: string; end: string }> = {};
    for (const k of Object.keys(h)) if (h[k].on) hours[k] = { start: h[k].start, end: h[k].end };
    try { await api.put("/specialist/me", { hours, days_off: off }); setM("اتحفظت مواعيدك. العملاء هيشوفوا الأوقات دي بس."); load(); } catch (x) { setE(errorText(x)); }
  };
  return (<div className="stack">
    <div className="pl-stats" style={{ gap: 10 }}><span className="tag ok">النهارده: {d.today_count} حجز</span><span className="tag mute">القادمة: {d.upcoming_count} حجز</span></div>
    <section className="card"><h3 style={{ marginTop: 0 }}>أيام وساعات تواجدي</h3><p className="muted" style={{ marginTop: 4 }}>اختار الأيام اللي بتكون موجود فيها وحدد الساعات. العميل بيحجز في الأوقات دي بس.</p>
      <div className="myh">{DOW_ORDER.map((i) => { const k = String(i); const v = h[k]; return (
        <div className={`myh-row ${v.on ? "on" : ""}`} key={k}>
          <label className="myh-d"><input type="checkbox" checked={v.on} onChange={(ev) => setH({ ...h, [k]: { ...v, on: ev.target.checked } })} /><b>{DAYN[i]}</b></label>
          {v.on ? <div className="myh-t"><input aria-label={`من - ${DAYN[i]}`} className="inp" type="time" dir="ltr" value={v.start} onChange={(ev) => setH({ ...h, [k]: { ...v, start: ev.target.value } })} /><span>إلى</span><input aria-label={`إلى - ${DAYN[i]}`} className="inp" type="time" dir="ltr" value={v.end} onChange={(ev) => setH({ ...h, [k]: { ...v, end: ev.target.value } })} /></div> : <span className="muted">إجازة</span>}
        </div>); })}</div></section>
    <section className="card"><h3 style={{ marginTop: 0 }}>أيام إجازة محددة</h3><p className="muted" style={{ marginTop: 4 }}>أي يوم تضيفه هنا مش هيظهر للحجز حتى لو من أيامك العادية.</p>
      <div className="myh-add"><input aria-label="تاريخ الإجازة" className="inp" type="date" dir="ltr" min={new Date().toISOString().slice(0, 10)} value={nd} onChange={(ev) => setNd(ev.target.value)} /><button className="btn sm" onClick={() => { if (nd && !off.includes(nd)) setOff([...off, nd].sort()); setNd(""); }}><I n="plus" />إضافة</button></div>
      <div className="myh-chips">{off.length ? off.map((x) => <span className="tag mute" key={x}>{fmtDate(x)}<button aria-label="حذف" onClick={() => setOff(off.filter((y) => y !== x))}><I n="xmark" /></button></span>) : <span className="muted">مفيش أيام إجازة.</span>}</div></section>
    <Msg ok={m} err={e} />
    <div><button className="btn" onClick={save}><I n="floppy-disk" />حفظ المواعيد</button></div>
  </div>);
}
const VIEW: Record<string, () => ReactNode> = { bookings: Bookings, myhours: MyHours, mybookings: () => <Bookings mine />, services: Services, schedule: Schedule, center: CenterForm, instructions: InstructionsEditor, works: Works, gallery: Gallery, specialists: Specialists, payments: Payments, staff: Staff, consults: Consults };

export default function Admin() {
  const { user, ready } = useAuth();
  const { link } = useCenter();
  const { tab } = useParams();
  if (!ready) return null;
  if (!user || !(user.role === "admin" || user.role === "staff" || user.role === "specialist" || (user.role === "super_admin" && getCenterSlug()))) return <Navigate to={link("/login")} replace />;
  const all = TABS.filter((t) => can(user, t[3]));
  const dual = (user.role === "admin" || user.role === "super_admin") && !!user.is_specialist;
  const DOC = ["mybookings", "myhours"];
  const inDoc = dual && !!tab && DOC.includes(tab);
  const mine = dual ? all.filter((t) => (DOC.includes(t[0])) === inDoc) : all;
  const cur = mine.find((t) => t[0] === tab) || mine[0];
  const View = VIEW[cur[0]];
  return (
    <div className="wrap"><div className="page-h adm-h"><h1>{user.role === "specialist" || inDoc ? "لوحة الدكتور" : "لوحة الإدارة"}</h1></div>
            <nav className="atabs" aria-label="أقسام الإدارة">{mine.map((t) => <Link key={t[0]} to={link(`/admin/${t[0]}`)} aria-selected={cur[0] === t[0]}><I n={t[2]} />{t[1]}</Link>)}</nav>
      <div style={{ marginTop: 12, paddingBottom: 90 }}><View /></div></div>
  );
}
