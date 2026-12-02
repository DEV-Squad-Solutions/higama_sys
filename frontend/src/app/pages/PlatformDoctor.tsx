import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { api, errorText } from "../lib/api";
import { useAuth } from "../lib/auth";
import { I, clean, num, ar } from "../lib/ui";
import { fmtDate, fmtTime } from "./Booking";
import { Msg } from "./Admin";

interface Ctr { id: number; name: string; name_ar: string | null; slug: string }
interface Doc { id: number; name: string; title: string | null }
interface Bk { id: number; booking_ref: string; status: string; appointment_date: string; appointment_start: string; guest_name: string | null; guest_phone: string | null; user?: { name: string; phone: string | null } | null; therapy_session?: { name_ar: string | null } | null; specialist?: { name: string } | null }
const ST: Record<string, string> = { pending: "قيد المراجعة", confirmed: "مؤكد", completed: "مكتمل", cancelled: "ملغي" };
const TONE: Record<string, string> = { pending: "warn", confirmed: "ok", completed: "mute", cancelled: "danger" };

/** Super admin: pick any center, then a doctor (or all doctors) and see that doctor's bookings. Read only. */
export default function PlatformDoctor() {
  const { user, ready } = useAuth();
  const [centers, setCenters] = useState<Ctr[]>([]);
  const [slug, setSlug] = useState(""); const [docs, setDocs] = useState<Doc[]>([]); const [doc, setDoc] = useState("");
  const [scope, setScope] = useState("upcoming"); const [rows, setRows] = useState<Bk[] | null>(null); const [err, setErr] = useState("");
  const H = (s: string) => ({ headers: { "X-Center": s } });
  useEffect(() => { if (user?.role === "super_admin") api.get<Ctr[]>("/centers").then((r) => setCenters(r.data)).catch((x) => setErr(errorText(x))); }, [user]);
  useEffect(() => {
    setDocs([]); setDoc(""); setRows(null);
    if (slug) api.get<Doc[]>("/admin/specialists", H(slug)).then((r) => setDocs(r.data)).catch((x) => setErr(errorText(x)));
  }, [slug]);
  useEffect(() => {
    if (!slug) return;
    setRows(null); setErr("");
    api.get<{ data: Bk[] }>("/bookings", { ...H(slug), params: { scope, ...(doc ? { specialist_id: doc } : {}) } }).then((r) => setRows(r.data.data)).catch((x) => setErr(errorText(x)));
  }, [slug, doc, scope]);
  if (!ready) return null;
  if (user?.role !== "super_admin") return <Navigate to="/login" replace />;
  const cur = centers.find((c) => c.slug === slug);
  return (<div className="wrap pl-doc" style={{ paddingBlock: 20 }}>
    <h1 style={{ marginBottom: 4 }}>لوحة الدكتور</h1>
    <p className="muted">اختار المركز، وبعدها الدكتور، وشوف حجوزاته. للعرض فقط.</p>
    <Msg err={err} />
    <div className="card" style={{ display: "grid", gap: 12 }}>
      <div className="fld"><label htmlFor="pd-c">المركز</label>
        <select id="pd-c" className="inp" value={slug} onChange={(e) => setSlug(e.target.value)}><option value="">اختار مركز...</option>{centers.map((c) => <option key={c.id} value={c.slug}>{c.name_ar || c.name}</option>)}</select></div>
      {slug ? <div className="fld"><label htmlFor="pd-d">الدكتور</label>
        <select id="pd-d" className="inp" value={doc} onChange={(e) => setDoc(e.target.value)}><option value="">كل دكاترة المركز</option>{docs.map((d) => <option key={d.id} value={d.id}>{d.name}{d.title ? ` · ${d.title}` : ""}</option>)}</select>
        {!docs.length ? <small className="muted">مفيش دكاترة متسجلين في المركز ده لسه.</small> : null}</div> : null}
      {slug ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{[["today", "النهارده"], ["upcoming", "الجاية"], ["past", "السابقة"]].map(([k, l]) => <button key={k} className={"btn sm " + (scope === k ? "" : "sec")} aria-pressed={scope === k} onClick={() => setScope(k)}>{l}</button>)}
        <a className="btn sm ghost" href={`/c/${slug}`} target="_blank" rel="noopener noreferrer"><I n="arrow-up-right-from-square" />فتح {cur?.name_ar || cur?.name}</a></div> : null}
    </div>
    {slug && !rows && !err ? <div className="card sk" style={{ height: 120, marginTop: 12 }} /> : null}
    {rows && !rows.length ? <div className="state"><span className="ic"><I n="calendar" /></span><h3>مفيش حجوزات</h3></div> : null}
    {rows?.map((b) => <article className="card bk" key={b.id} style={{ marginTop: 12 }}><div className="h"><h3>{b.user?.name || b.guest_name}</h3><span className={"tag " + (TONE[b.status] || "mute")}>{ST[b.status] || b.status}</span></div>
      <div className="meta"><span>{clean(b.therapy_session?.name_ar)}</span><span>{fmtDate(b.appointment_date.slice(0, 10))} · <bdi>{fmtTime(b.appointment_start.slice(0, 5))}</bdi></span><span><bdi>{ar(b.user?.phone || b.guest_phone)}</bdi></span>{b.specialist ? <span>{b.specialist.name}</span> : null}<span dir="ltr">{b.booking_ref}</span></div></article>)}
    {rows?.length ? <p className="muted" style={{ marginTop: 12 }}>{num(rows.length)} حجز (أول ٢٠)</p> : null}
  </div>);
}
