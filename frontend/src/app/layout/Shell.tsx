import { waLink } from "../lib/wa";
import { useEffect, useRef, useState } from "react";
import { siteText, siteTextOverride } from "../lib/texts";
import { api } from "../lib/api";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useCenter } from "../lib/center";
import { useAuth, homeFor } from "../lib/auth";
import { setMode, useMode } from "../lib/brand";
import { I, clean } from "../lib/ui";
import "../lib/bars.js";

export function Logo({ size = 44 }: { size?: number }) {
  const { center, slug } = useCenter();
  const src = center?.logo_path ? (center.logo_path.startsWith("http") || center.logo_path.startsWith("/") ? center.logo_path : `/v2/storage/${center.logo_path}`) : !slug || slug === "elsharawy-recovery" ? "/assets/logo-er.webp" : null;
  return src
    ? <img src={src} alt="" width={size} height={size} style={{ height: size, width: "auto" }} />
    : <span className="lmark" style={{ width: size, height: size }}><span>{(center?.name || "?")[0]}</span></span>;
}

/** Back in the header on the profile page: returns to the page the user came from (browser history), or to the area's home when the page was opened directly. */
function HeaderBack({ fallback }: { fallback: string }) {
  const nav = useNavigate();
  const loc = useLocation();
  if (!/\/profile\/?$/.test(loc.pathname)) return null;
  const canPop = typeof window !== "undefined" && ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;
  return <button type="button" className="mode-btn hdr-back" aria-label="رجوع" title="رجوع" onClick={() => (canPop ? nav(-1) : nav(fallback, { replace: true }))}><I n="arrow-right" /></button>;
}

function Header() {
  const { center, link } = useCenter();
  const { user } = useAuth();
  const [firstSlug, setFirstSlug] = useState<string | null>(null);
  useEffect(() => { if (user?.role === "super_admin") api.get<{ slug: string }[]>("/centers").then((r) => setFirstSlug(r.data[0]?.slug || null)).catch(() => undefined); }, [user?.role]);
  const loc = useLocation();
  const onLogin = /\/login\/?$/.test(loc.pathname);   // on the login page the header button submits the form
  if (user?.role === "super_admin" && !/^\/c\//.test(loc.pathname)) return (
    <header className="hdr"><div className="wrap in">
      <HeaderBack fallback="/platform" />
      <Link className="logo" to="/platform"><span><b>المنصة</b><small>إدارة المراكز والمستخدمين</small></span></Link>
      <nav className="nav" aria-label="التنقل الرئيسي"><NavLink to="/platform">المنصة</NavLink><a href={firstSlug ? `/c/${firstSlug}` : "/"} target="_blank" rel="noopener noreferrer">واجهة العميل <I n="arrow-up-right-from-square" /></a></nav>
      <div className="acc">
        <AccountMenu plain />
      </div>
    </div></header>
  );
  return (
    <header className="hdr"><div className="wrap in">
      <HeaderBack fallback={user ? link(homeFor(user)) : link("/")} />
      <Link className="logo" to={link("/")}><Logo /><span><b dir="ltr">{center?.name}</b>{center?.name_ar ? <small>{center.name_ar}</small> : null}</span></Link>
      <nav className="nav" aria-label="التنقل الرئيسي">
        <NavLink to={link("/")} end>الرئيسية</NavLink>
        <NavLink to={link("/services")}>الخدمات</NavLink>
        <NavLink to={link("/consult")}>استشارة</NavLink>
        <NavLink to={link("/guide")}>دليل الحجامة</NavLink>
        <NavLink to={link("/bookings")}>حجوزاتي</NavLink>
      </nav>
      <div className="acc">
        {user ? null : <ModeButton />}
        {user && user.role !== "customer" ? <Link className="mode-btn" to={link(homeFor(user))} aria-label={user.role === "super_admin" ? "المنصة" : "لوحة التحكم"} title={user.role === "super_admin" ? "المنصة" : "لوحة التحكم"}><I n="gauge-high" /></Link> : null}
        {user ? <AccountMenu /> : <>
          {onLogin ? <button type="submit" form="login-form" className="btn sm sec login-btn login-submit"><I n="right-to-bracket" /><span className="login-label">تسجيل الدخول</span></button> : <Link className="btn sm sec login-btn" to={link("/login")}><I n="right-to-bracket" /><span className="login-label">تسجيل الدخول</span></Link>}
          <Link className="btn sm signup-btn" to={link("/signup")}><I n="user-plus" /><span className="signup-label">إنشاء حساب</span></Link>
        </>}
      </div>
    </div></header>
  );
}

/** One account menu behind the avatar everywhere: profile edit, settings, theme, logout. */
export function AccountMenu({ plain = false }: { plain?: boolean }) {
  const { user, logout } = useAuth();
  const { link } = useCenter();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [chosen] = useMode();
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc); document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);
  if (!user) return null;
  const to = (p2: string) => (plain ? p2 : link(p2));
  return (
    <div className="acct" ref={ref}>
      <button type="button" className="avatar" aria-label="قائمة الحساب" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((v) => !v)}>
        {user.avatar_url ? <img src={new URL(user.avatar_url, location.origin).pathname} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <I n="user" />}
      </button>
      {open ? <div className="acct-menu" role="menu" aria-label="قائمة الحساب">
        <div className="acct-who"><b>{user.name}</b></div>
        <Link role="menuitem" className="acct-item" to={to("/profile")} onClick={() => setOpen(false)}><I n="user-pen" /><span>تعديل بياناتي</span></Link>
        <div className="acct-theme" role="radiogroup" aria-label="المظهر">
          <span className="acct-theme-l"><I n="circle-half-stroke" /> المظهر</span>
          <div className="acct-seg">{([["auto", "تلقائي", "wand-magic-sparkles"], ["light", "نهاري", "sun"], ["dark", "ليلي", "moon"]] as const).map(([v, l, ic]) => <button key={v} type="button" role="radio" aria-checked={chosen === v} onClick={() => setMode(v)}><I n={ic} /><span>{l}</span></button>)}</div>
        </div>
        <button type="button" role="menuitem" className="acct-item danger" onClick={async () => { setOpen(false); await logout(); nav(to("/")); }}><I n="right-from-bracket" /><span>تسجيل الخروج</span></button>
      </div> : null}
    </div>
  );
}

/** Day / night switch, remembered on this device. Until it is used, the phone's own setting decides. */
export function ModeButton() {
  const [, now] = useMode();
  return <button type="button" className="mode-btn" aria-label={now === "dark" ? "الوضع النهاري" : "الوضع الليلي"} title={now === "dark" ? "الوضع النهاري" : "الوضع الليلي"} onClick={() => setMode(now === "dark" ? "light" : "dark")}><I n={now === "dark" ? "sun" : "moon"} /></button>;
}

function TabBar() {
  const { link } = useCenter();
  return (
    <nav className="tabbar" aria-label="التنقل">
      <NavLink to={link("/")} end><I n="house" /><span>الرئيسية</span></NavLink>
      <NavLink to={link("/services")}><I n="list" /><span>الخدمات</span></NavLink>
      <NavLink className="cta" to={link("/book")}><span className="pill"><I n="calendar-plus" /><span>احجز</span></span></NavLink>
      <NavLink to={link("/bookings")}><I n="clipboard-list" /><span>حجوزاتي</span></NavLink>
    </nav>
  );
}

function Footer() {
  const { center, link, slug } = useCenter();
  const [footServices, setFootServices] = useState<{ id: number; name: string; name_ar: string | null }[] | null>(null);
  useEffect(() => {
    api.get("/sessions").then((r) => {
      const d = Array.isArray(r.data) ? r.data : r.data?.data;
      if (Array.isArray(d)) setFootServices((d as { id: number; name: string; name_ar: string | null }[]).slice(0, 8));
    }).catch(() => undefined);
  }, [slug]);
  if (!center) return null;
  const wa = waLink(center.whatsapp);
  const FT = (k: string, d: string) => siteTextOverride(center.content, k) || d;
  const soc: Record<string, string> = { facebook: "facebook-f", tiktok: "tiktok", instagram: "instagram", youtube: "youtube", x: "x-twitter" };
  return (
    <footer className="site-foot"><div className="wrap">
      <div className="fgrid">
        <div className="fbrand"><Link className="logo" to={link("/")}><Logo size={52} /><span><b dir="ltr">{center.name}</b></span></Link>
          {center.tagline ? <p className="ftag">{center.tagline}</p> : null}
          {center.content?.footer_about ? <p className="fabout">{center.content.footer_about}</p> : null}
          <div className="row fcta"><Link className="btn sm" to={link("/book")}><I n="calendar-check" />{FT("footer_btn_book", "احجز جلستك")}</Link>{wa ? <a className="btn sm sec" href={wa} target="_blank" rel="noopener noreferrer"><I n="comments" />{FT("footer_btn_wa", "كلمنا واتساب")}</a> : null}</div></div>
        <nav className="fcol" aria-label="الخدمات"><h2>{FT("footer_col_services", "الخدمات")}</h2><ul>
          {(footServices || []).slice(0, 8).map((x) => <li key={x.id}><Link to={link(`/service/${x.id}`)}>{clean(x.name_ar || x.name)}</Link></li>)}
          {footServices && footServices.length ? <li><Link to={link("/services")}>كل الخدمات</Link></li> : null}
        </ul></nav>
        <nav className="fcol" aria-label="روابط مهمة"><h2>{FT("footer_col_links", "روابط مهمة")}</h2><ul>
          <li><Link to={link("/about")}>من نحن</Link></li>
          <li><Link to={link("/guide")}>دليل الحجامة</Link></li>
          <li><Link to={link("/consult")}>استشارة</Link></li>
          <li><Link to={link("/gallery")}>معرض الأعمال</Link></li>
          <li><Link to={link("/works")}>سابقة الأعمال</Link></li></ul></nav>
        <address className="fcol" style={{ fontStyle: "normal" }}><h2>{FT("footer_col_contact", "تواصل معنا")}</h2><ul>
          {center.phone ? <li><a href={`tel:${center.phone}`}><i className="fa-solid fa-phone" /><span dir="ltr">{center.phone}</span></a></li> : null}
          {center.map_url ? <li><a href={center.map_url} target="_blank" rel="noopener noreferrer"><i className="fa-solid fa-map-location-dot" /><span>{FT("footer_map", "الموقع على الخريطة")}</span></a></li> : null}
          {center.address ? <li className="fadr"><i className="fa-solid fa-location-dot" /><span>{center.address}</span></li> : null}
        </ul><div className="socials">
          {wa ? <a href={wa} aria-label="واتساب" target="_blank" rel="noopener noreferrer"><i className="fa-brands fa-whatsapp" /></a> : null}
          {(center.socials || []).filter((s) => /^https?:\/\//i.test(s.url)).map((s, i) => soc[s.type]
            ? <a key={i} href={s.url} aria-label={s.label || s.type} target="_blank" rel="noopener noreferrer"><i className={`fa-brands fa-${soc[s.type]}`} /></a>
            : <a key={i} className="soc-other" href={s.url} target="_blank" rel="noopener noreferrer"><i className="fa-solid fa-link" /><span>{s.label || s.url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</span></a>)}
        </div></address>
      </div></div>
      <div className="wrap fcopy"><span>{siteText(center.content, "footer_note").replace("{year}", String(new Date().getFullYear())).replace("{name}", center.name || "")}</span></div>
    </footer>
  );
}


/** Customer-facing frame: header, page, footer, mobile tab bar. */
export default function Shell() {
  const { pathname } = useLocation();
  const { user, ready } = useAuth();
  const sa = user?.role === "super_admin" && !/^\/c\//.test(pathname);   // at the platform root a super admin sees platform items only; inside a center he sees that center's dashboards too
  useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);
  const flow = /\/book(\/|$)/.test(pathname);
  useEffect(() => { document.documentElement.classList.toggle("flow", flow); }, [flow]);
  // A super admin only works in the platform area (and own profile): everything else goes back there.
  const rest = pathname.replace(/^\/c\/[^/]+/, "") || "/";
  if (sa && ready && !/^\/(platform|profile)(\/|$)/.test(rest)) return <Navigate to="/platform" replace />;
  return (<>
    <Header />
    <main id="app" className="page" tabIndex={-1}><Outlet /></main>
    {flow || sa ? null : <Footer />}
    {sa ? null : <TabBar />}
  </>);
}
