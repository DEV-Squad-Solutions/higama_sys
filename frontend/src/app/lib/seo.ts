import type { Center } from "./api";

const PRIVATE = /^\/(admin|platform|login|signup|forgot-password|reset-password|verify-email|profile|bookings|book|pay)(\/|$)/;

function tag(sel: string, make: () => HTMLElement): HTMLElement {
  let el = document.head.querySelector<HTMLElement>(sel);
  if (!el) { el = make(); document.head.appendChild(el); }
  return el;
}
const meta = (attr: "name" | "property", key: string, value: string | null) => {
  const el = tag(`meta[${attr}="${key}"]`, () => { const m = document.createElement("meta"); m.setAttribute(attr, key); return m; });
  if (value) el.setAttribute("content", value); else el.remove();
};

/** Same wording as the server (App\Support\Seo) so crawlers that run JavaScript and ones that do not see the same page. */
export function applySeo(c: Center, path: string, origin = window.location.origin) {
  const name = c.name_ar || c.name;
  const rest0 = path.replace(/^\/c\/[^/]+/, "") || "/";
  const sub = ({ "/services": "خدماتنا", "/about": "من نحن", "/gallery": "معرض الأعمال", "/works": "سابقة الأعمال" } as Record<string, string>)[rest0];
  const title = sub ? `${sub} | ${name}`.slice(0, 70) : `${name} | ${c.tagline || (c.city ? "في " + c.city : "احجز جلستك أونلاين")}`.slice(0, 70);
  const desc = (c.description || c.tagline || `${name} - احجز جلستك أونلاين`).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
  const rest = path.replace(/^\/c\/[^/]+/, "") || "/";
  const priv = PRIVATE.test(rest);
  const url = `${origin}/c/${encodeURIComponent(c.slug)}${rest === "/" ? "" : rest}`;
  const img = c.content?.hero_image_url || null;
  document.title = title;
  document.documentElement.lang = "ar";
  meta("name", "description", desc);
  meta("name", "robots", priv ? "noindex, nofollow" : "index, follow, max-image-preview:large");
  (tag('link[rel="canonical"]', () => { const l = document.createElement("link"); l.rel = "canonical"; return l; }) as HTMLLinkElement).href = priv ? `${origin}/c/${encodeURIComponent(c.slug)}` : url;
  meta("property", "og:type", "website"); meta("property", "og:site_name", name); meta("property", "og:locale", "ar_EG");
  meta("property", "og:title", title); meta("property", "og:description", desc); meta("property", "og:url", url); meta("property", "og:image", img);
  meta("name", "twitter:card", img ? "summary_large_image" : "summary"); meta("name", "twitter:title", title); meta("name", "twitter:description", desc); meta("name", "twitter:image", img);
  const ld = {
    "@context": "https://schema.org", "@type": "HealthAndBeautyBusiness", name, alternateName: c.name_ar ? c.name : undefined,
    url: `${origin}/c/${encodeURIComponent(c.slug)}`, description: desc, image: img || undefined, telephone: c.phone || undefined, email: c.email || undefined, inLanguage: "ar",
    address: c.address || c.city ? { "@type": "PostalAddress", streetAddress: c.address || undefined, addressLocality: c.city || undefined, addressCountry: "EG" } : undefined,
    geo: c.lat != null && c.lng != null ? { "@type": "GeoCoordinates", latitude: Number(c.lat), longitude: Number(c.lng) } : undefined,
    hasMap: c.map_url || undefined, sameAs: (c.socials || []).map((s) => s.url).filter(Boolean),
  };
  const s = tag('script[type="application/ld+json"]', () => { const e = document.createElement("script"); e.type = "application/ld+json"; return e; });
  s.textContent = JSON.stringify(ld).replace(/</g, "\\u003c");
}
