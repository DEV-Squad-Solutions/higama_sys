import { waLink } from "../lib/wa";
import { useEffect, useState } from "react";
import { siteTextOverride } from "../lib/texts";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, errorText, type Service } from "../lib/api";
import { useCenter } from "../lib/center";
import { useAuth } from "../lib/auth";
import { I, money, num, ar, catName, clean } from "../lib/ui";

export function useServices() {
  const [list, setList] = useState<Service[] | null>(null);
  const [err, setErr] = useState(false);
  const { slug } = useCenter();
  useEffect(() => {
    setList(null);
    setErr(false);
    api
      .get("/sessions")
      .then((r) => {
        // accepts [...] or { data: [...] }; anything else (HTML, odd object) is treated as an error
        const d = Array.isArray(r.data) ? r.data : r.data?.data;
        if (Array.isArray(d)) setList(d as Service[]);
        else setErr(true);
      })
      .catch(() => setErr(true));
  }, [slug]);
  return { list, err };
}

/** Image links come back absolute; keep only the path so they always load from the site's own origin. */
export const own = (u: string | null) => {
  if (!u) return null;
  try {
    return new URL(u).pathname;
  } catch {
    return u;
  }
};
const img = (s: Service) => own(s.image_url) || own(s.icon_url);
export const SvcImg = ({ s, size }: { s: Service; size: number }) =>
  img(s) ? (
    <img
      className="simg"
      src={img(s)!}
      alt={clean(s.name_ar || s.name)}
      width={size}
      height={size}
      loading="lazy"
    />
  ) : (
    <span className="simg sicon" style={{ width: size, height: size }}>
      <I n="hand-holding-heart" />
    </span>
  );

export function SvcCard({ s, level = 3, bookLabel }: { s: Service; level?: 2 | 3; bookLabel?: string }) {
  const { link } = useCenter();
  const H = (level === 2 ? "h2" : "h3") as "h2" | "h3";
  return (
    <article className="card svc">
      <div className="svc-top">
        <div className="simgw">
          <SvcImg s={s} size={64} />
        </div>
        <div className="svc-id">
          <H>
            <Link to={link(`/service/${s.id}`)}>
              {clean(s.name_ar || s.name)}
            </Link>
          </H>
          <div className="meta">
            <span className="tag mute">{catName(s.category)}</span>
            <span>
              <I n="clock" /> {num(s.duration_minutes)} دقيقة
            </span>
          </div>
        </div>
      </div>
      <p className="muted clamp svc-d">
        {(s.description || "").split("\n")[0]}
      </p>
      <div className="svc-meta">
        <span className="price">{money(s.price)}</span>
      </div>
      <Link className="btn" to={link(`/book?s=${s.id}`)}>{bookLabel || "احجز الآن"}</Link>
    </article>
  );
}

interface SpecialistLite {
  id: number;
  name: string;
  title: string | null;
  bio: string | null;
  photo_path: string | null;
}

/** Public specialists list ({ specialists: [...] }); failures simply hide the section. */
function useSpecialists() {
  const [list, setList] = useState<SpecialistLite[] | null>(null);
  const { slug } = useCenter();
  useEffect(() => {
    setList(null);
    api
      .get("/specialists")
      .then((r) => {
        const d = Array.isArray(r.data) ? r.data : r.data?.specialists;
        setList(Array.isArray(d) ? (d as SpecialistLite[]) : []);
      })
      .catch(() => setList([]));
  }, [slug]);
  return list;
}

interface TestimonialLite { id: number; name: string; role: string | null; text: string; rating: number }

/** Published testimonials managed from the admin panel; failures hide the section. */
function useTestimonials(v = 0) {
  const [list, setList] = useState<TestimonialLite[] | null>(null);
  const { slug } = useCenter();
  useEffect(() => {
    api.get("/testimonials").then((r) => setList(Array.isArray(r.data) ? (r.data as TestimonialLite[]) : [])).catch(() => setList([]));
  }, [slug, v]);
  return list;
}

interface GalleryLite { id: number; type: string; caption: string | null; image_url: string | null; after_url: string | null; poster_url: string | null }

/** Published gallery items for the home carousel; failures simply hide the section. */
function useGalleryItems() {
  const [list, setList] = useState<GalleryLite[] | null>(null);
  const { slug } = useCenter();
  useEffect(() => {
    setList(null);
    const get = (retry: boolean) => api.get("/gallery").then((r) => setList(Array.isArray(r.data) ? (r.data as GalleryLite[]) : [])).catch(() => { if (retry) setTimeout(() => get(false), 1500); else setList([]); });
    get(true);
    const again = () => { if (document.visibilityState === "visible") api.get("/gallery").then((r) => { if (Array.isArray(r.data)) setList(r.data as GalleryLite[]); }).catch(() => undefined); };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [slug]);
  return list;
}

/** Published works (سابقة الأعمال) for the home section; failures simply hide it. */
function useHomeWorks() {
  const [list, setList] = useState<{ id: number; title: string; image_url: string | null; video_url?: string | null }[] | null>(null);
  const { slug } = useCenter();
  useEffect(() => {
    setList(null);
    api.get("/works").then((r) => { const d = r.data as unknown; setList(Array.isArray(d) ? d : (d as { data?: [] })?.data || []); }).catch(() => setList([]));
  }, [slug]);
  return list;
}

/** Number of branches, used for the home stats strip. */
function useBranchCount() {
  const [n, setN] = useState<number | null>(null);
  const { slug } = useCenter();
  useEffect(() => {
    setN(null);
    api
      .get("/branches")
      .then((r) => setN(Array.isArray(r.data) ? r.data.length : null))
      .catch(() => setN(null));
  }, [slug]);
  return n;
}

/** Content images may be stored as a full URL, a root path, or a storage path. */
const contentImg = (c: Record<string, string> | null, ...keys: string[]) => {
  const v = keys.map((k) => c?.[k]).find(Boolean);
  if (!v) return null;
  return v.startsWith("http") || v.startsWith("/") ? v : `/storage/${v}`;
};

type HomeSec = { title?: string | null; sub?: string | null; items?: Record<string, string>[] | null };
/** Text a center admin edited for a home section, or the built-in default when blank. */
const homeSec = (content: Record<string, any> | null | undefined, key: string): HomeSec => (content?.home?.[key] as HomeSec) || {};
const pick = (v: string | null | undefined, def: string) => (v && v.trim() ? v : def);

export const HOME_WHY = [
  {
    i: "user-doctor",
    t: "أيدٍ خبيرة",
    d: "أخصائيون معتمدون بخبرة تتجاوز ١٢ سنة في الحجامة والعلاج الطبيعي.",
  },
  {
    i: "shield-heart",
    t: "أمان وتعقيم",
    d: "أدوات معقّمة لكل جلسة وبروتوكولات نظافة صارمة نلتزم بها.",
  },
  {
    i: "clipboard-check",
    t: "خطة على مقاسك",
    d: "تقييم أولي لكل حالة وخطة جلسات واضحة قبل ما نبدأ.",
  },
  {
    i: "headset",
    t: "متابعة مستمرة",
    d: "بنطمن عليك بعد الجلسة ونتابع تقدمك خطوة بخطوة.",
  },
];

export const HOME_STEPS = [
  {
    t: "اختار الخدمة",
    d: "اتصفح الخدمات واختار الجلسة المناسبة لحالتك.",
  },
  {
    t: "حدّد الموعد",
    d: "شوف الأوقات المتاحة واختار اليوم والساعة اللي تناسبك.",
  },
  {
    t: "احضر جلستك",
    d: "استقبال وترحيب، جلسة مريحة، ومتابعة بعد ما تخلص.",
  },
];


export const HOME_FAQ = [
  {
    q: "الحجامة بتوجع؟",
    a: "الإحساس بسيط جدًا وغالبًا مجرد ضغط خفيف. الأخصائي بيشرح كل خطوة وبيطمنك قبل ما يبدأ، وبتخرج من الجلسة مرتاح.",
  },
  {
    q: "كم جلسة أحتاج؟",
    a: "بيحددها الأخصائي بعد التقييم الأول حسب حالتك وهدفك من العلاج. في حالات بتكفيها جلسة واحدة، وفي حالات محتاجة برنامج متابعة.",
  },
  {
    q: "فيه أوقات متاحة مساءً؟",
    a: "أيوه، في مواعيد صباحية ومسائية على مدار الأسبوع. هتلاقي الأوقات المتاحة قدامك أثناء الحجز وتقدر تختار اللي يناسبك.",
  },
  {
    q: "هل الحجامة مناسبة لكل الأعمار؟",
    a: "مناسبة لمعظم الأعمار، لكن فيه حالات معينة محتاجة استشارة طبية الأول (زي الحمل أو مشاكل التجلط). كلّمنا وبنوضّح لك كل حاجة.",
  },
  {
    q: "إزاي أحجز؟",
    a: "دوس على «احجز جلستك الآن»، اختار الخدمة والموعد وأكّد الحجز في دقيقة واحدة. ولو محتاج مساعدة كلّمنا على واتساب.",
  },
];

const State = ({
  icon,
  title,
  text,
}: {
  icon: string;
  title: string;
  text: string;
}) => (
  <div className="state">
    <span className="ic">
      <I n={icon} />
    </span>
    <h3>{title}</h3>
    <p className="muted">{text}</p>
  </div>
);
const Skeleton = () => (
  <div className="grid c2">
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="card sk" style={{ height: 180 }} />
    ))}
  </div>
);

function Feedback({ onSaved }: { onSaved: () => void }) {
  const [mine, setMine] = useState<{ text: string; rating: number } | null>(null);
  const [text, setText] = useState(""); const [rating, setRating] = useState(5); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [open, setOpen] = useState(false);
  useEffect(() => { api.get("/my/testimonial").then((r) => { if (r.data && r.data.id) { setMine(r.data); setText(r.data.text); setRating(r.data.rating); } }).catch(() => undefined); }, []);
  const send = async () => { setErr(""); setMsg(""); try { await api.post("/my/testimonial", { text: text.trim(), rating }); setMine({ text: text.trim(), rating }); setOpen(false); setMsg("شكراً لرأيك! ظهر في الصفحة."); onSaved(); } catch (x) { setErr(errorText(x)); } };
  return (<div className="card" style={{ marginTop: 12 }}>
    {msg ? <p className="notice ok" role="status">{msg}</p> : null}
    {!open ? <button className="btn sec" onClick={() => { setMsg(""); setOpen(true); }}><I n="pen" />{mine ? "عدّل رأيك" : "اكتب رأيك"}</button> : <div className="bk">
      {err ? <p className="notice err" role="alert">{err}</p> : null}
      <div className="fld"><label htmlFor="fb-r">تقييمك</label><select id="fb-r" className="inp" value={rating} onChange={(e) => setRating(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}</select></div>
      <div className="fld"><label htmlFor="fb-t">رأيك</label><textarea id="fb-t" className="inp" maxLength={600} value={text} onChange={(e) => setText(e.target.value)} /></div>
      <button className="btn" disabled={text.trim().length < 3} onClick={send}><I n="check" />إرسال</button></div>}
  </div>);
}

export function Home() {
  const { center, link } = useCenter();
  const { list, err } = useServices();
  const specialists = useSpecialists();
  const gallery = useGalleryItems();
  const works = useHomeWorks();
  const [qv, setQv] = useState(0);
  const quotes = useTestimonials(qv);
  const { user } = useAuth();
  const branchCount = useBranchCount();
  if (!center) return null;

  const H = (k: string) => homeSec(center.content, k);
  const hidden: string[] = center.content?.home?.hidden || [];
  const show = (k: string) => !hidden.includes(k);
  const statItems = (H("stats") as { items?: { t?: string; d?: string }[] }).items || [];
  const st = (i: number, auto: string) => pick(statItems[i]?.t, auto);
  /** كل الأرقام بأرقام عربية وعلامة + في نفس المكان، عشان التلاتة يتقروا زي بعض */
  const statFig = (v: string) => { const t = ar(v).trim(); return t.includes("+") ? "+" + t.replace(/\+/g, "") : t; };
  const stl = (i: number, auto: string) => pick(statItems[i]?.d, auto);
  const whyItems = H("why").items?.length ? (H("why").items as { i?: string; t: string; d: string }[]) : HOME_WHY;
  const stepItems = H("how").items?.length ? (H("how").items as { t: string; d: string }[]) : HOME_STEPS;
  const faqItems = H("faq").items?.length ? (H("faq").items as { q: string; a: string }[]) : HOME_FAQ;
  const heroImg = contentImg(center.content, "hero_bg_url", "hero_bg") || "/images/hero-bg.webp";
  const heroPerson = own(contentImg(center.content, "hero_image_url", "hero_image"));
  const heroStyleRaw = center.content?.hero_style as string | undefined;
  const heroStyle = heroStyleRaw === "full" || heroStyleRaw === "cover" ? heroStyleRaw : "arch";   // القوس هو الافتراضي
  const TXO = (k: string) => siteTextOverride(center.content, k);   // نص الأدمن لو موجود، وإلا الافتراضي بتاع القسم
  const wa = waLink(center.whatsapp);
  const years = Math.max(1, Number(center.content?.years_experience) || 12);

  return (
    <>
      {heroStyle === "arch" ? (
        <section
          className="hero-arch"
          style={{
            backgroundImage: `linear-gradient(180deg,var(--arch-veil-1) 0%,var(--arch-veil-2) 100%), url(${own(heroImg) || "/images/hero-bg.webp"})`,
          }}
        >
          <div className="wrap">
            <div className="arch-card">
              {heroPerson ? (
                <div className="arch">
                  <img src={heroPerson} alt={center.name_ar || center.name} width={615} height={1100} loading="lazy" decoding="async" />
                </div>
              ) : null}
              <div className="hero-copy arch-copy">
          <div className="hero-word">
            {(center.name || "").split(" ").slice(0, -1).join(" ")}{" "}
            <span>{(center.name || "").split(" ").slice(-1)[0]}</span>
          </div>
          {center.tagline ? (
            <div className="eyebrow">{center.tagline}</div>
          ) : null}
          <h1>
            {TXO("hero_title") || pick(H("hero").title, center.content?.hero_title || "جلسات احترافية بأيدي خبراء معتمدين")}
          </h1>
          <p className="lead">
            {TXO("hero_sub") || pick(H("hero").sub, "رعاية متكاملة للحجامة والعلاج الطبيعي — احجز جلستك في دقيقة واحدة.")}
          </p>
          <div className="row hero-cta">
            <Link className="btn" to={link("/book")}>
              <I n="calendar-check" />
              {TXO("btn_book") || "احجز جلستك الآن"}
            </Link>
            {center.phone ? (
              <a className="btn sec" href={`tel:${center.phone}`}>
                <I n="phone" />
                {TXO("btn_call") || "تواصل معنا"}
              </a>
            ) : null}
            {wa ? (
              <a
                className="btn sec"
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
              >
                <I n="whatsapp" brand />
                {TXO("btn_wa") || "واتساب"}
              </a>
            ) : null}
          </div>
          <div className="hero-badges">
            <span>
              <I n="user-doctor" /> {TXO("badge_1") || "أخصائيون معتمدون"}
            </span>
            <span>
              <I n="shield-heart" /> {TXO("badge_2") || "تعقيم وأمان"}
            </span>
            <span>
              <I n="clock" /> {TXO("badge_3") || "مواعيد مرنة"}
            </span>
          </div>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section
          className={`hero${heroStyle === "full" && heroPerson ? " has-person" : ""}`}
          style={{
            backgroundImage: `linear-gradient(180deg,rgba(6,26,60,.80) 0%,rgba(8,32,72,.58) 45%,rgba(6,26,60,.86) 100%), url(${own(heroImg) || "/images/hero-bg.webp"})`,
          }}
        >
          <div className="wrap hero-in">
            <div className="hero-copy">
          <div className="hero-word">
            {(center.name || "").split(" ").slice(0, -1).join(" ")}{" "}
            <span>{(center.name || "").split(" ").slice(-1)[0]}</span>
          </div>
          {center.tagline ? (
            <div className="eyebrow">{center.tagline}</div>
          ) : null}
          <h1>
            {TXO("hero_title") || pick(H("hero").title, center.content?.hero_title || "جلسات احترافية بأيدي خبراء معتمدين")}
          </h1>
          <p className="lead">
            {TXO("hero_sub") || pick(H("hero").sub, "رعاية متكاملة للحجامة والعلاج الطبيعي — احجز جلستك في دقيقة واحدة.")}
          </p>
          <div className="row hero-cta">
            <Link className="btn" to={link("/book")}>
              <I n="calendar-check" />
              {TXO("btn_book") || "احجز جلستك الآن"}
            </Link>
            {center.phone ? (
              <a className="btn sec" href={`tel:${center.phone}`}>
                <I n="phone" />
                {TXO("btn_call") || "تواصل معنا"}
              </a>
            ) : null}
            {wa ? (
              <a
                className="btn sec"
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
              >
                <I n="whatsapp" brand />
                {TXO("btn_wa") || "واتساب"}
              </a>
            ) : null}
          </div>
          <div className="hero-badges">
            <span>
              <I n="user-doctor" /> {TXO("badge_1") || "أخصائيون معتمدون"}
            </span>
            <span>
              <I n="shield-heart" /> {TXO("badge_2") || "تعقيم وأمان"}
            </span>
            <span>
              <I n="clock" /> {TXO("badge_3") || "مواعيد مرنة"}
            </span>
          </div>
            </div>
            {heroStyle === "full" && heroPerson ? (
              <div className="hero-person">
                <img src={heroPerson} alt={center.name_ar || center.name} width={615} height={1100} fetchPriority="high" />
              </div>
            ) : null}
          </div>
        </section>
      )}

      <section className="stats-strip">
        <div className="wrap">
          <div className="stats" aria-label="أرقام سريعة">
          <div className="stat">
            <span className="si">
              <I n="spa" />
            </span>
            <div>
              <b>{statFig(st(0, list ? `${num(list.length)}+` : "—"))}</b>
              <span>{TXO("stat_1") || stl(0, "خدمة علاجية")}</span>
            </div>
          </div>
          <div className="stat">
            <span className="si">
              <I n="user-doctor" />
            </span>
            <div>
              <b>{statFig(st(1, specialists ? `${num(specialists.length)}+` : "—"))}</b>
              <span>{TXO("stat_2") || stl(1, "أخصائي معتمد")}</span>
            </div>
          </div>
          {branchCount ? (
            <div className="stat">
              <span className="si">
                <I n="location-dot" />
              </span>
              <div>
                <b>{statFig(st(2, num(branchCount)))}</b>
                <span>{TXO("stat_3") || stl(2, "فرع لخدمتك")}</span>
              </div>
            </div>
          ) : null}
          <div className="stat">
            <span className="si">
              <I n="award" />
            </span>
            <div>
              <b>{statFig(st(3, `${num(years)}+`))}</b>
              <span>{TXO("stat_4") || stl(3, "سنة خبرة")}</span>
            </div>
          </div>
          </div>
        </div>
      </section>

      <div className="wrap">
      {show("services") ? <section className="sect" id="services">
        <div className="sh">
          <div>
            <h2>{pick(H("services").title, "خدماتنا")}</h2>
            <p className="muted">{pick(H("services").sub, "اختر جلستك واحجز في دقيقة")}</p>
          </div>
          <Link className="btn sm ghost" to={link("/services")}>
            كل الخدمات{list ? ` (${num(list.length)})` : ""}{" "}
            <I n="chevron-left" />
          </Link>
        </div>
        {err ? (
          <State
            icon="wifi"
            title="تعذر تحميل الخدمات"
            text="جرّب تاني بعد شوية."
          />
        ) : !list ? (
          <Skeleton />
        ) : !list.length ? (
          <State
            icon="box-open"
            title="مفيش خدمات متاحة حاليًا"
            text="بنجهز خدمات جديدة، وكلّمنا لو حابب تستفسر."
          />
        ) : (
          <div className="grid c2 svc-grid">
            {list.slice(0, 9).map((s) => (
              <SvcCard key={s.id} s={s} bookLabel={TXO("svc_btn") || undefined} />
            ))}
          </div>
        )}
      </section> : null}

      <section className="sect consult-sec" id="consult">
        <div className="sh">
          <span className="consult-pill">متاح الآن</span>
          <div>
            <h2>{TXO("consult_title") || "استشارة متخصصة"}</h2>
            <p className="muted">{TXO("consult_sub") || "تحدث مع أحد متخصصينا واحصل على رد مباشر خلال وقت قصير"}</p>
          </div>
        </div>
        <div className="consult-card">
          {user ? (
            <>
              <div className="lock"><I n="comments" /></div>
              <h3>استشاراتك معانا</h3>
              <p>ابعت استشارتك وفريق المركز يرد عليك في أقرب وقت.</p>
              <Link className="btn" to={link("/consult")}><I n="paper-plane" /> اكتب استشارتك</Link>
            </>
          ) : (
            <>
              <div className="lock"><I n="lock" /></div>
              <h3>يجب تسجيل الدخول أولاً</h3>
              <p>لإرسال استشارة أو متابعة ردودك</p>
              <Link className="btn" to={link("/login")}><I n="right-to-bracket" /> تسجيل الدخول</Link>
            </>
          )}
        </div>
      </section>

      {show("why") ? <section className="sect" id="why">
        <div className="sh">
          <div>
            <h2>{pick(H("why").title, "ليه تختارنا؟")}</h2>
            <p className="muted">{pick(H("why").sub, "رعاية متكاملة من أول تقييم لحد ما ترجع لنشاطك.")}</p>
          </div>
        </div>
        <div className="why-grid">
          {whyItems.map((w) => (
            <div className="why-card" key={w.t + (w.d || "")}>
              <span className="why-i">
                <I n={w.i || "circle-check"} />
              </span>
              <div>
                <b>{w.t}</b>
                <p>{w.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section> : null}

      {show("how") ? <section className="sect" id="how">
        <div className="sh">
          <div>
            <h2>{pick(H("how").title, "احجز في ٣ خطوات")}</h2>
            <p className="muted">{pick(H("how").sub, "من غير مكالمات ولا انتظار — كله أونلاين.")}</p>
          </div>
        </div>
        <ol className="how">
          {stepItems.map((s, i) => (
            <li key={s.t}>
              <span className="n">{num(i + 1)}</span>
              <b>{s.t}</b>
              <p>{s.d}</p>
            </li>
          ))}
        </ol>
      </section> : null}

      {show("team") && specialists && specialists.length ? (
        <section className="sect" id="team">
          <div className="sh">
            <div>
              <h2>{pick(H("team").title, "فريقنا")}</h2>
              <p className="muted">{pick(H("team").sub, "أخصائيون معتمدون يهتمون بكل تفصيلة.")}</p>
            </div>
          </div>
          <div className="team-grid">
            {specialists.slice(0, 4).map((sp) => {
              const photo = sp.photo_path
                ? sp.photo_path.startsWith("http") ||
                  sp.photo_path.startsWith("/")
                  ? sp.photo_path
                  : `/storage/${sp.photo_path}`
                : null;
              return (
                <article className="doc-card" key={sp.id}>
                  {photo ? (
                    <img src={photo} alt={sp.name} width={74} height={74} loading="lazy" />
                  ) : (
                    <span className="dav">
                      <I n="user-doctor" />
                    </span>
                  )}
                  <b>{sp.name}</b>
                  {sp.title ? <small>{sp.title}</small> : null}
                  {sp.bio ? <p className="clamp">{sp.bio}</p> : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {show("gallery") && gallery && gallery.some((g) => g.image_url || g.after_url || g.poster_url) ? (
        <section className="sect" id="gallery">
          <div className="sh">
            <div>
              <h2>{pick(H("gallery").title, "معرض الأعمال")}</h2>
              <p className="muted">{pick(H("gallery").sub, "لقطات من داخل المركز.")}</p>
            </div>
            <Link className="btn sm sec" to={link("/gallery")}>شوف الكل</Link>
          </div>
          <div className="gal-rail">
            {gallery.slice(0, 12).map((g) => {
              const src = own(g.image_url || g.after_url || g.poster_url);
              return src ? (
                <Link className="gal-card" key={g.id} to={link("/gallery")} aria-label={g.caption || "صورة من المعرض"}>
                  <img src={src} alt={g.caption || ""} loading="lazy" />
                  {g.caption ? <span className="gal-cap">{g.caption}</span> : null}
                </Link>
              ) : null;
            })}
          </div>
        </section>
      ) : null}

      {show("works") && works && works.length ? (
        <section className="sect" id="works">
          <div className="sh">
            <div>
              <h2>{pick(H("works").title, "سابقة الأعمال")}</h2>
              <p className="muted">{pick(H("works").sub, "شغل حقيقي مع عملاء حقيقيين.")}</p>
            </div>
            <Link className="btn sm sec" to={link("/works")}>شوف الكل</Link>
          </div>
          <div className="gal-rail">
            {works.slice(0, 12).map((w) => {
              const src = own(w.image_url);
              return (
                <Link className="gal-card" key={w.id} to={link("/works")} aria-label={w.title}>
                  {src ? <img src={src} alt={w.title} loading="lazy" /> : w.video_url ? <video src={own(w.video_url)!} preload="metadata" muted playsInline /> : null}
                  <span className="gal-cap">{w.title}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {show("reviews") && quotes && (quotes.length || user?.role === "customer") ? <section className="sect" id="reviews">
        <div className="sh">
          <div>
            <h2>{pick(H("reviews").title, "آراء عملائنا")}</h2>
            <p className="muted">{pick(H("reviews").sub, "تجارب حقيقية من ناس اختاروا يبدأوا رحلة الاستشفاء.")}</p>
          </div>
        </div>
        <div className="quotes">
          {quotes.map((q) => (
            <figure className="quote" key={q.id}>
              <div className="qstars" aria-label={`${q.rating} من 5`}>
                {Array.from({ length: Math.min(5, Math.max(1, q.rating)) }, (_, i) => i).map((i) => (
                  <I n="star" key={i} />
                ))}
              </div>
              <blockquote>{q.text}</blockquote>
              <figcaption>
                <span className="qav">{(q.name || "ع")[0]}</span>
                <div>
                  <b>{q.name}</b>
                  {q.role ? <small>{q.role}</small> : null}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
        {user?.role === "customer" ? <Feedback onSaved={() => setQv((x) => x + 1)} /> : null}
      </section> : null}

      {show("about") && center.description ? (
        <section className="sect" id="about">
          <div className="card about-card">
            <div>
              <h2>{pick(H("about").title, "من نحن")}</h2>
              <p
                className="muted"
                style={{ fontSize: 16, margin: "6px 0 14px" }}
              >
                {center.description}
              </p>
              <Link className="btn sm sec" to={link("/about")}>
                اعرف أكثر
              </Link>
            </div>
            <ul className="vals">
              <li>
                <I n="circle-check" /> فريق متخصص وخطة علاج فردية لكل حالة.
              </li>
              <li>
                <I n="circle-check" /> التزام كامل بالمواعيد ومتابعة بعد الجلسة.
              </li>
              <li>
                <I n="circle-check" /> بيئة هادئة ومريحة من أول ما تدخل.
              </li>
            </ul>
          </div>
        </section>
      ) : null}

      {show("faq") ? <section className="sect" id="faq">
        <div className="sh">
          <div>
            <h2>{pick(H("faq").title, "أسئلة شائعة")}</h2>
            <p className="muted">{pick(H("faq").sub, "كل اللي محتاج تعرفه قبل جلستك.")}</p>
          </div>
        </div>
        <div className="faq">
          {faqItems.map((f) => (
            <details key={f.q}>
              <summary>
                {f.q}
                <I n="chevron-down" />
              </summary>
              <div className="faq-a">{f.a}</div>
            </details>
          ))}
        </div>
      </section> : null}

      {show("cta") ? <section className="cta-band" aria-labelledby="cta-title">
        <div>
          <h2 id="cta-title">{TXO("cta_title") || pick(H("cta").title, "جاهز تبدأ رحلة الاستشفاء؟")}</h2>
          <p>{TXO("cta_sub") || pick(H("cta").sub, "احجز جلستك في دقيقة واحدة، وفريقنا هيتواصل معاك لتأكيد الموعد.")}</p>
        </div>
        <div className="row">
          <Link className="btn" to={link("/book")}>
            <I n="calendar-check" /> {TXO("cta_btn") || "احجز الآن"}
          </Link>
          {wa ? (
            <a
              className="btn sec"
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
            >
              <I n="whatsapp" brand /> {TXO("cta_wa") || "واتساب"}
            </a>
          ) : null}
        </div>
      </section> : null}
      </div>
    </>
  );
}

export function Services() {
  const { list, err } = useServices();
  const { center } = useCenter();
  const [q, setQ] = useSearchParams();
  const cat = q.get("cat") || "all";
  const cats = Array.from(
    new Set((list || []).map((s) => s.category).filter(Boolean)),
  ) as string[];
  const shown = (list || []).filter((s) => cat === "all" || s.category === cat);
  return (
    <div className="wrap">
      <div className="page-h">
        <h1>{siteTextOverride(center?.content, "services_page_title") || "خدماتنا"}</h1>
        <p className="muted">{siteTextOverride(center?.content, "services_page_sub") || "اختر جلستك واحجز في دقيقة"}</p>
      </div>
      {err ? (
        <State
          icon="wifi"
          title="تعذر تحميل الخدمات"
          text="اتأكد من اتصالك بالإنترنت وجرّب تاني."
        />
      ) : !list ? (
        <Skeleton />
      ) : !list.length ? (
        <State
          icon="box-open"
          title="لا توجد خدمات متاحة حالياً"
          text="بنجهز خدمات جديدة. تقدر تتواصل معانا مباشرة."
        />
      ) : (
        <>
          <div className="filters" role="group" aria-label="تصفية الخدمات">
            {[["all", "الكل"], ...cats.map((k) => [k, catName(k)])].map(
              ([v, l]) => (
                <button
                  key={v}
                  className="fbtn"
                  aria-pressed={cat === v}
                  onClick={() => setQ(v === "all" ? {} : { cat: v })}
                >
                  {l}
                </button>
              ),
            )}
          </div>
          <div className="grid c2 svc-grid">
            {shown.map((s) => (
              <SvcCard key={s.id} s={s} level={2} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function ServiceDetail() {
  const { id } = useParams();
  const { list, err } = useServices();
  const { link } = useCenter();
  const s = list?.find((x) => String(x.id) === id);
  if (err)
    return (
      <div className="wrap">
        <State icon="wifi" title="تعذر تحميل الخدمة" text="جرّب تاني." />
      </div>
    );
  if (!list)
    return (
      <div className="narrow">
        <div className="card sk" style={{ height: 260 }} />
      </div>
    );
  if (!s)
    return (
      <div className="wrap">
        <State
          icon="circle-question"
          title="الخدمة غير موجودة"
          text="ممكن تكون اتشالت أو الرابط غلط."
        />
        <div className="row" style={{ justifyContent: "center" }}>
          <Link className="btn" to={link("/services")}>
            كل الخدمات
          </Link>
        </div>
      </div>
    );
  return (
    <div className="narrow">
      <Link className="back" to={link("/services")}>
        <I n="arrow-right" /> الخدمات
      </Link>
      <div className="dhead">
        <SvcImg s={s} size={120} />
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: 30 }}>{clean(s.name_ar || s.name)}</h1>
          <div className="row" style={{ gap: 12, marginTop: 6 }}>
            <span className="muted">
              <I n="clock" /> {num(s.duration_minutes)} دقيقة
            </span>
            <span className="tag mute">{catName(s.category)}</span>
          </div>
        </div>
      </div>
      {String(s.description || "").trim() ? (
        <div className="card" style={{ marginTop: 16 }}>
          <p style={{ whiteSpace: "pre-line" }}>{s.description}</p>
        </div>
      ) : null}
      <div
        className="card row"
        style={{ justifyContent: "space-between", marginTop: 12 }}
      >
        <span className="price">{money(s.price)}</span>
        <Link className="btn" to={link(`/book?s=${s.id}`)}>
          <I n="calendar-check" />
          احجز الآن
        </Link>
      </div>
    </div>
  );
}
