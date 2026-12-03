import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, setCenterSlug, type Center } from "./api";
import { applyBrand } from "./brand";
import { applySeo } from "./seo";
import { useLocation } from "react-router-dom";

interface Ctx { center: Center | null; slug: string | null; base: string; link: (p: string) => string; missing: boolean }
const C = createContext<Ctx>({ center: null, slug: null, base: "", link: (p) => p, missing: false });
export const useCenter = () => useContext(C);

/** slug === null is the main site (first center); /c/<name> selects another center. */
export function CenterProvider({ slug, children }: { slug: string | null; children: ReactNode }) {
  const [center, setCenter] = useState<Center | null>(null);
  const [missing, setMissing] = useState(false);
  setCenterSlug(slug);
  useEffect(() => {
    setMissing(false);
    api.get<Center>(slug ? `/centers/${encodeURIComponent(slug)}` : "/center")
      .then((r) => { setCenter(r.data); applyBrand(r.data.theme); document.title = r.data.name; })
      .catch(() => setMissing(true));
  }, [slug]);
  // A tab left open (or restored from the background) shows the latest admin changes when it comes back.
  useEffect(() => {
    const again = () => { if (document.visibilityState === "visible") api.get<Center>(slug ? `/centers/${encodeURIComponent(slug)}` : "/center").then((r) => { setCenter(r.data); applyBrand(r.data.theme); }).catch(() => undefined); };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [slug]);
  const { pathname } = useLocation();
  useEffect(() => { if (center && (!slug || center.slug === slug)) applySeo(center, slug ? pathname : `/c/${center.slug}${pathname === "/" ? "" : pathname}`); }, [center, pathname, slug]);
  const base = slug ? `/c/${slug}` : "";
  return <C.Provider value={{ center, slug, base, link: (p) => base + p, missing }}>{children}</C.Provider>;
}
