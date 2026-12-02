import { waLink } from "../lib/wa";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useCenter } from "../lib/center";
import { useAuth, homeFor } from "../lib/auth";
import { setMode, useMode } from "../lib/brand";
import { I } from "../lib/ui";
import "../lib/bars.js";

export function Logo({ size = 44 }: { size?: number }) {
  const { center, slug } = useCenter();
  const src = center?.logo_path ? (center.logo_path.startsWith("http") || center.logo_path.startsWith("/") ? center.logo_path : `/v2/storage/${center.logo_path}`) : !slug ? "/assets/logo-er.webp" : null;
  return src
    ? <img src={src} alt="" width={size} height={size} style={{ height: size, width: "auto" }} />
    : <span className="lmark" style={{ width: size, height: size }}><span>{(center?.name || "?")[0]}</span></span>;
}

function Header() {
  const { center, link } = useCenter();
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [firstSlug, setFirstSlug] = useState<string | null>(null);
  useEffect(() => { if (user?.role === "super_admin") api.get<{ slug: string }[]>("/centers").then((r) => setFirstSlug(r.data[0]?.slug || null)).catch(() => undefined); }, [user?.role]);
  const loc = useLocation();
  if (user?.role === "super_admin" && !/^\/c\//.test(loc.pathname)) return (
    <header className="hdr"><div className="wrap in">
      <Link className="logo" to="/platform"><span><b>المنصة</b><small>إدارة المراكز والمستخدمين</small></span></Link>
      <nav className="nav" aria-label="التنقل الرئيسي"><NavLink to="/platform">المنصة</NavLink><a href={firstSlug ? `/c/${firstSlug}` : "/"} target="_blank" rel="noopener noreferrer">واجهة العميل <I n="arrow-up-right-from-square" /></a></nav>
      <div className="acc">
        <Link className="avatar" to="/profile" aria-label="حسابي" style={{ overflow: "hidden" }}>{user.avatar_url ? <img src={new URL(user.avatar_url, location.origin).pathname} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (user.name || "أ")[0]}</Link>
        <button className="btn sm ghost logout" aria-label="تسجيل الخروج" title="تسجيل الخروج" onClick={async () => { await logout(); nav("/"); }}><I n="right-from-bracket" /></button>
      </div>
    </div></header>
  );
  return (
    <header className="hdr"><div className="wrap in">
      <Link className="logo" to={link("/")}><Logo /><span><b dir="ltr">{center?.name}</b>{center?.name_ar ? <small>{center.name_ar}</small> : null}</span></Link>
      <nav className="nav" aria-label="التنقل الرئيسي">
        <NavLink to={link("/")} end>الرئيسية</NavLink>
        <NavLink to={link("/services")}>الخدمات</NavLink>
        <NavLink to={link("/gallery")}>معرض الأعمال</NavLink>
        <NavLink to={link("/works")}>سابقة الأعمال</NavLink>
        <NavLink to={link("/bookings")}>حجوزاتي</NavLink>
        {user && user.role !== "customer" ? <NavLink to={link(homeFor(user))}>{user.role === "super_admin" ? "المنصة" : "الإدارة"}</NavLink> : null}
      </nav>
      <div className="acc">
        <ModeButton />
        <Link className="btn sm" to={link("/book")}><I n="calendar-check" />احجز جلستك الآن</Link>
        {user ? (<>
          <Link className="avatar" to={link("/profile")} aria-label="حسابي" style={{ overflow: "hidden" }}>{user.avatar_url ? <img src={new URL(user.avatar_url, location.origin).pathname} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (user.name || "أ")[0]}</Link>
          <button className="btn sm ghost logout" aria-label="تسجيل الخروج" title="تسجيل الخروج" onClick={async () => { await logout(); nav(link("/")); }}><I n="right-from-bracket" /></button>
        </>) : <Link className="btn sm sec login-btn" to={link("/login")}><I n="right-to-bracket" /><span className="login-label">دخول</span></Link>}
      </div>
    </div></header>
  );
}

/** Day / night switch, remembered on this device. Until it is used, the phone's own setting decides. */
export function ModeButton() {
  const [, now] = useMode();
  return <button type="button" className="mode-btn" aria-label={now === "dark" ? "الوضع النهاري" : "الوضع الليلي"} title={now === "dark" ? "الوضع النهاري" : "الوضع الليلي"} onClick={() => setMode(now === "dark" ? "light" : "dark")}><I n={now === "dark" ? "sun" : "moon"} /></button>;
}

function TabBar() {
  const { link } = useCenter();
  const { user } = useAuth();
  return (
    <nav className="tabbar" aria-label="التنقل">
      <NavLink to={link("/")} end><I n="house" /><span>الرئيسية</span></NavLink>
      <NavLink to={link("/services")}><I n="list" /><span>الخدمات</span></NavLink>
      <NavLink className="cta" to={link("/book")}><span className="pill"><I n="calendar-plus" /><span>احجز</span></span></NavLink>
      <NavLink to={link("/bookings")}><I n="clipboard-list" /><span>حجوزاتي</span></NavLink>
      {user ? <NavLink to={link("/profile")}><I n="user" /><span>الملف الشخصي</span></NavLink> : <NavLink to={link("/login")}><I n="right-to-bracket" /><span>دخول</span></NavLink>}
    </nav>
  );
}

function Footer() {
  const { center, link } = useCenter();
  if (!center) return null;
  const wa = waLink(center.whatsapp);
  const soc: Record<string, string> = { facebook: "facebook-f", tiktok: "tiktok", instagram: "instagram", youtube: "youtube", x: "x-twitter" };
  return (
    <footer className="site-foot"><div className="wrap">
      <div className="fgrid">
        <div className="fbrand"><Link className="logo" to={link("/")}><Logo size={52} /><span><b dir="ltr">{center.name}</b></span></Link>
          {center.tagline ? <p className="ftag">{center.tagline}</p> : null}
          {center.content?.footer_about ? <p className="fabout">{center.content.footer_about}</p> : null}
          <div className="row fcta"><Link className="btn sm" to={link("/book")}><I n="calendar-check" />احجز جلستك</Link>{wa ? <a className="btn sm sec" href={wa} target="_blank" rel="noopener noreferrer"><I n="comments" />كلمنا واتساب</a> : null}</div></div>
        <nav className="fcol" aria-label="روابط مهمة"><h4>روابط مهمة</h4><ul>
          <li><Link to={link("/about")}>من نحن</Link></li><li><Link to={link("/gallery")}>معرض الأعمال</Link></li><li><Link to={link("/works")}>سابقة الأعمال</Link></li></ul></nav>
        <address className="fcol" style={{ fontStyle: "normal" }}><h4>تواصل معنا</h4><ul>
          {center.phone ? <li><a href={`tel:${center.phone}`}><i className="fa-solid fa-phone" /><span dir="ltr">{center.phone}</span></a></li> : null}
          {center.map_url ? <li><a href={center.map_url} target="_blank" rel="noopener noreferrer"><i className="fa-solid fa-map-location-dot" /><span>الموقع على الخريطة</span></a></li> : null}
          {center.address ? <li className="fadr"><i className="fa-solid fa-location-dot" /><span>{center.address}</span></li> : null}
        </ul><div className="socials">
          {wa ? <a href={wa} aria-label="واتساب" target="_blank" rel="noopener noreferrer"><i className="fa-brands fa-whatsapp" /></a> : null}
          {(center.socials || []).filter((s) => /^https?:\/\//i.test(s.url)).map((s, i) => soc[s.type]
            ? <a key={i} href={s.url} aria-label={s.label || s.type} target="_blank" rel="noopener noreferrer"><i className={`fa-brands fa-${soc[s.type]}`} /></a>
            : <a key={i} className="soc-other" href={s.url} target="_blank" rel="noopener noreferrer"><i className="fa-solid fa-link" /><span>{s.label || s.url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</span></a>)}
        </div></address>
      </div></div>
      <div className="wrap fcopy"><span>جميع الحقوق محفوظة © {new Date().getFullYear()} · {center.name}</span></div>
    </footer>
  );
}


/** Every dashboard this person can open in this center, as one clean switcher (platform, admin, specialist, customer). */
function RoleSwitch() {
  const { user } = useAuth();
  const { link } = useCenter();
  const { pathname } = useLocation();
  if (!user) return null;
  const inCenter = /^\/c\//.test(pathname);
  const rest = pathname.replace(/^\/c\/[^/]+/, "") || "/";
  const sa = user.role === "super_admin";
  const adm = user.role === "admin" || user.role === "staff" || (sa && inCenter);
  const doc = user.role === "specialist" || !!user.is_specialist;
  const items: { k: string; to: string; label: string; icon: string; on: boolean }[] = [];
  if (sa) items.push({ k: "platform", to: link("/platform"), label: "المنصة", icon: "layer-group", on: /^\/platform(\/?$)/.test(rest) });
  if (adm) items.push({ k: "admin", to: link("/admin"), label: "لوحة الإدارة", icon: "user-shield", on: /^\/admin/.test(rest) && !/^\/admin\/(mybookings|myhours)/.test(rest) && !(user.role === "specialist") });
  if (doc) items.push({ k: "doc", to: link(user.role === "specialist" ? "/admin" : "/admin/mybookings"), label: "لوحة الدكتور", icon: "user-doctor", on: user.role === "specialist" ? /^\/admin/.test(rest) : /^\/admin\/(mybookings|myhours)/.test(rest) });
  if (sa && !inCenter) items.push({ k: "pdoc", to: "/platform/doctor", label: "لوحة الدكتور", icon: "user-doctor", on: /^\/platform\/doctor/.test(rest) });
  if (items.length && (inCenter || !sa)) items.push({ k: "cust", to: link("/"), label: "واجهة العميل", icon: "eye", on: !/^\/(admin|platform)/.test(rest) });
  if (items.length) items.push({ k: "me", to: link("/profile"), label: "معلوماتي وصورتي", icon: "user-pen", on: /^\/profile/.test(rest) });   // every non-customer role: own info + photo one tap away
  if (items.length < 2) return null;
  return <nav className="rsw wrap" aria-label="تبديل اللوحة" style={{ "--n": items.length } as React.CSSProperties}>{items.map((i) => <Link key={i.k} to={i.to} className={`pill-b ${i.on ? "on" : ""}`} aria-current={i.on ? "page" : undefined}><I n={i.icon} />{i.label}</Link>)}</nav>;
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
    <RoleSwitch />
    <main id="app" className="page" tabIndex={-1}><Outlet /></main>
    {flow || sa ? null : <Footer />}
    {sa ? null : <TabBar />}
  </>);
}
