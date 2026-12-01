import { waLink } from "../lib/wa";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, type Service } from "../lib/api";
import { useCenter } from "../lib/center";
import { I, money, num, catName, clean } from "../lib/ui";

export function useServices() {
  const [list, setList] = useState<Service[] | null>(null);
  const [err, setErr] = useState(false);
  const { slug } = useCenter();
  useEffect(() => { setList(null); setErr(false); api.get<Service[]>("/sessions").then((r) => setList(r.data)).catch(() => setErr(true)); }, [slug]);
  return { list, err };
}

/** Image links come back absolute; keep only the path so they always load from the site's own origin. */
export const own = (u: string | null) => { if (!u) return null; try { return new URL(u).pathname; } catch { return u; } };
const img = (s: Service) => own(s.image_url) || own(s.icon_url);
export const SvcImg = ({ s, size }: { s: Service; size: number }) => img(s)
  ? <img className="simg" src={img(s)!} alt="" width={size} height={size} loading="lazy" />
  : <span className="simg sicon" style={{ width: size, height: size }}><I n="hand-holding-heart" /></span>;

export function SvcCard({ s }: { s: Service }) {
  const { link } = useCenter();
  return (
    <article className="card svc"><div className="svc-top"><div className="simgw"><SvcImg s={s} size={64} /></div><div className="svc-id">
      <h3><Link to={link(`/service/${s.id}`)}>{clean(s.name_ar || s.name)}</Link></h3>
      <div className="meta"><span className="tag mute">{catName(s.category)}</span><span><I n="clock" /> {num(s.duration_minutes)} دقيقة</span></div></div></div>
      {(s.description || "").trim() ? <p className="muted clamp svc-d">{(s.description || "").split("\n")[0]}</p> : null}
      <div className="svc-foot"><span className="price">{money(s.price)}</span><div className="row">
        <Link className="btn sm ghost" to={link(`/service/${s.id}`)}>التفاصيل</Link><Link className="btn sm" to={link(`/book?s=${s.id}`)}>احجز الآن</Link></div></div></article>
  );
}

const State = ({ icon, title, text }: { icon: string; title: string; text: string }) => (
  <div className="state"><span className="ic"><I n={icon} /></span><h3>{title}</h3><p className="muted">{text}</p></div>
);
const Skeleton = () => <div className="grid c2">{[0, 1, 2, 3].map((i) => <div key={i} className="card sk" style={{ height: 180 }} />)}</div>;

export function Home() {
  const { center, link } = useCenter();
  const { slug } = useCenter();
  const { list } = useServices();
  if (!center) return null;
  return (
    <div className="wrap">
      <section className="hero"><div>
        {center.tagline ? <div className="eyebrow">{center.tagline}</div> : null}
        <h1>{center.content?.hero_title || "جلسات احترافية بأيدي خبراء معتمدين"}</h1>
        <p className="lead">احجز جلستك في دقيقة واحدة.</p>
        <div className="row"><Link className="btn" to={link("/book")}><I n="calendar-check" />احجز جلستك الآن</Link>
          {center.phone ? <a className="btn sec" href={`tel:${center.phone}`}><I n="phone" />تواصل معنا</a> : null}
          {waLink(center.whatsapp) ? <a className="btn sec" href={waLink(center.whatsapp)!} target="_blank" rel="noopener noreferrer"><I n="whatsapp" brand />استفسر على واتساب</a> : null}</div>
      </div>
        {center.content?.hero_image_url || !slug ? <div className="hero-photo"><div className={`hp-arch ${center.content?.hero_image_url ? "up" : ""}`}><img src={own(center.content?.hero_image_url || null) || "/assets/team-photo.webp"} alt="" width={615} height={1100} fetchPriority="high" /></div>
          {!slug ? <img className="hp-logo" src="/assets/logo-er.webp" alt="" width={120} height={120} /> : null}</div> : null}
      </section>
      <section className="sect" id="services"><div className="sh"><div><h2>خدماتنا</h2><p className="muted">اختر جلستك واحجز في دقيقة</p></div>
        <Link className="btn sm ghost" to={link("/services")}>كل الخدمات{list ? ` (${num(list.length)})` : ""} <I n="chevron-left" /></Link></div>
        {!list ? <Skeleton /> : <div className="grid c2" style={{ marginTop: 14 }}>{list.slice(0, 4).map((s) => <SvcCard key={s.id} s={s} />)}</div>}
      </section>
      {center.description ? <section className="sect"><div className="card about-card"><div><h2>من نحن</h2><p className="muted" style={{ fontSize: 17, margin: "6px 0 14px" }}>{center.description}</p><Link className="btn sm sec" to={link("/about")}>اعرف أكثر</Link></div></div></section> : null}
    </div>
  );
}

export function Services() {
  const { list, err } = useServices();
  const [q, setQ] = useSearchParams();
  const cat = q.get("cat") || "all";
  const cats = Array.from(new Set((list || []).map((s) => s.category).filter(Boolean))) as string[];
  const shown = (list || []).filter((s) => cat === "all" || s.category === cat);
  return (
    <div className="wrap"><div className="page-h"><h1>خدماتنا</h1><p className="muted">اختر جلستك واحجز في دقيقة</p></div>
      {err ? <State icon="wifi" title="تعذر تحميل الخدمات" text="اتأكد من اتصالك بالإنترنت وجرّب تاني." />
        : !list ? <Skeleton />
        : !list.length ? <State icon="box-open" title="لا توجد خدمات متاحة حالياً" text="بنجهز خدمات جديدة. تقدر تتواصل معانا مباشرة." />
        : (<>
          <div className="filters" role="group" aria-label="تصفية الخدمات">
            {[["all", "الكل"], ...cats.map((k) => [k, catName(k)])].map(([v, l]) => <button key={v} className="fbtn" aria-pressed={cat === v} onClick={() => setQ(v === "all" ? {} : { cat: v })}>{l}</button>)}
          </div>
          <div className="grid c2">{shown.map((s) => <SvcCard key={s.id} s={s} />)}</div></>)}
    </div>
  );
}

export function ServiceDetail() {
  const { id } = useParams();
  const { list, err } = useServices();
  const { link } = useCenter();
  const s = list?.find((x) => String(x.id) === id);
  if (err) return <div className="wrap"><State icon="wifi" title="تعذر تحميل الخدمة" text="جرّب تاني." /></div>;
  if (!list) return <div className="narrow"><div className="card sk" style={{ height: 260 }} /></div>;
  if (!s) return <div className="wrap"><State icon="circle-question" title="الخدمة غير موجودة" text="ممكن تكون اتشالت أو الرابط غلط." /><div className="row" style={{ justifyContent: "center" }}><Link className="btn" to={link("/services")}>كل الخدمات</Link></div></div>;
  return (
    <div className="narrow"><Link className="back" to={link("/services")}><I n="arrow-right" /> الخدمات</Link>
      <div className="dhead"><SvcImg s={s} size={120} /><div style={{ minWidth: 0 }}><h1 style={{ fontSize: 30 }}>{clean(s.name_ar || s.name)}</h1>
        <div className="row" style={{ gap: 12, marginTop: 6 }}><span className="muted"><I n="clock" /> {num(s.duration_minutes)} دقيقة</span><span className="tag mute">{catName(s.category)}</span></div></div></div>
      <div className="card" style={{ marginTop: 16 }}><p style={{ whiteSpace: "pre-line" }}>{s.description}</p></div>
      <div className="card row" style={{ justifyContent: "space-between", marginTop: 12 }}><span className="price">{money(s.price)}</span><Link className="btn" to={link(`/book?s=${s.id}`)}><I n="calendar-check" />احجز الآن</Link></div>
    </div>
  );
}
