import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, errorText } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useCenter } from "../lib/center";
import { I } from "../lib/ui";
import { own } from "./Public";

const Empty = ({ icon, t, p }: { icon: string; t: string; p: string }) => <div className="state"><span className="ic"><I n={icon} /></span><h3>{t}</h3><p className="muted">{p}</p></div>;
const useList = <T,>(path: string) => {
  const { slug } = useCenter();
  const [d, setD] = useState<T[] | null>(null); const [err, setErr] = useState(false);
  useEffect(() => { setD(null); api.get<T[]>(path).then((r) => setD(r.data)).catch(() => setErr(true)); }, [path, slug]);
  return { d, err };
};

export function About() {
  const { center, link } = useCenter();
  const { d: branches } = useList<{ id: number; name: string; address: string | null; maps_url: string | null; is_primary: boolean }>("/branches");
  if (!center) return null;
  return (
    <div className="narrow"><div className="page-h"><h1>من نحن</h1>{center.tagline ? <p className="muted">{center.tagline}</p> : null}</div>
      <div className="card"><p style={{ whiteSpace: "pre-line", fontSize: 17 }}>{center.description || "لسه ما اتكتبش تعريف عن المركز."}</p></div>
      <div className="card" style={{ marginTop: 12, display: "grid", gap: 10 }}><h3>تواصل معنا</h3>
        {center.phone ? <a className="sumline" href={`tel:${center.phone}`}><span><I n="phone" /> تليفون</span><b dir="ltr">{center.phone}</b></a> : null}
        {center.whatsapp ? <a className="sumline" href={`https://wa.me/${center.whatsapp.replace(/\D/g, "")}`}><span><I n="whatsapp" brand /> واتساب</span><b dir="ltr">{center.whatsapp}</b></a> : null}
        {center.address ? <div className="sumline"><span><I n="location-dot" /> العنوان</span><b>{center.address}</b></div> : null}
        {center.map_url ? <a className="btn sec" href={center.map_url} target="_blank" rel="noopener"><I n="map-location-dot" />افتح الخريطة</a> : null}
        {(branches || []).length > 1 ? branches!.map((b) => <div key={b.id} className="sumline"><span>{b.name}</span><b>{b.address}</b></div>) : null}</div>
      <div className="row" style={{ justifyContent: "center", marginTop: 16 }}><Link className="btn" to={link("/book")}><I n="calendar-check" />احجز جلستك</Link></div></div>
  );
}

interface Work { id: number; title: string; client: string | null; work_date: string | null; description: string | null; result: string | null; image_url: string | null }
export function Works() {
  const { d, err } = useList<Work>("/works");
  return (
    <div className="wrap"><div className="page-h"><h1>سابقة الأعمال</h1><p className="muted">شغل حقيقي مع عملاء حقيقيين.</p></div>
      {err ? <Empty icon="wifi" t="تعذر التحميل" p="جرّب تاني." /> : !d ? <div className="card sk" style={{ height: 160 }} /> : !d.length ? <Empty icon="briefcase" t="لسه مفيش أعمال منشورة" p="هنضيف أعمالنا هنا قريب." />
        : <div className="grid c2">{d.map((w) => <article key={w.id} className="card">{w.image_url ? <img src={own(w.image_url)!} alt="" style={{ width: "100%", borderRadius: 12, marginBottom: 10 }} loading="lazy" /> : null}
          <h3>{w.title}</h3><p className="muted" style={{ fontSize: 14 }}>{[w.client, w.work_date].filter(Boolean).join(" · ")}</p>{w.description ? <p>{w.description}</p> : null}{w.result ? <span className="tag ok">{w.result}</span> : null}</article>)}</div>}
    </div>
  );
}

interface G { id: number; type: "one" | "ba" | "video"; caption: string | null; image_url: string | null; before_url: string | null; after_url: string | null; video_url: string | null; poster_url: string | null }
export function Gallery() {
  const { d, err } = useList<G>("/gallery");
  return (
    <div className="wrap"><div className="page-h"><h1>معرض الأعمال</h1><p className="muted">صور وفيديوهات من داخل المركز.</p></div>
      {err ? <Empty icon="wifi" t="تعذر التحميل" p="جرّب تاني." /> : !d ? <div className="card sk" style={{ height: 160 }} /> : !d.length ? <Empty icon="images" t="المعرض فاضي حالياً" p="هنضيف صور وفيديوهات قريب." />
        : <div className="grid c2">{d.map((g) => <figure key={g.id} className="card" style={{ margin: 0 }}>
          {g.type === "video" && g.video_url ? <video controls preload="none" poster={own(g.poster_url) || undefined} src={own(g.video_url)!} style={{ width: "100%", borderRadius: 12 }} />
            : g.type === "ba" ? <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}><img src={own(g.before_url)!} alt="قبل" loading="lazy" style={{ width: "100%", borderRadius: 10 }} /><img src={own(g.after_url)!} alt="بعد" loading="lazy" style={{ width: "100%", borderRadius: 10 }} /></div>
            : <img src={own(g.image_url)!} alt={g.caption || ""} loading="lazy" style={{ width: "100%", borderRadius: 12 }} />}
          {g.caption ? <figcaption style={{ marginTop: 8 }}>{g.caption}</figcaption> : null}</figure>)}</div>}
    </div>
  );
}

export function Profile() {
  const { user, ready, logout } = useAuth();
  const { link } = useCenter();
  const [f, setF] = useState({ name: "", phone: "" }); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  useEffect(() => { if (user) setF({ name: user.name, phone: user.phone || "" }); }, [user]);
  if (!ready) return null;
  if (!user) return <div className="narrow"><Empty icon="lock" t="سجّل دخول الأول" p="عشان تشوف بياناتك." /><div className="row" style={{ justifyContent: "center" }}><Link className="btn" to={link("/login")}>دخول</Link></div></div>;
  const save = async (e: FormEvent) => { e.preventDefault(); setMsg(""); setErr(""); try { await api.put("/me", { name: f.name, phone: f.phone || null }); setMsg("تم الحفظ."); } catch (x) { setErr(errorText(x)); } };
  return (
    <div className="narrow"><div className="page-h"><h1>حسابي</h1><p className="muted">{user.email || user.phone}</p></div>
      <form className="card" onSubmit={save}>{msg ? <div className="notice ok">{msg}</div> : null}{err ? <div className="notice err">{err}</div> : null}
        <div className="fld"><label htmlFor="p-n">الاسم</label><input id="p-n" className="inp" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div className="fld"><label htmlFor="p-p">الموبايل</label><input id="p-p" className="inp" dir="ltr" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
        <div className="row"><button className="btn" type="submit">حفظ</button><button className="btn ghost" type="button" onClick={() => logout()}>تسجيل خروج</button></div></form></div>
  );
}
