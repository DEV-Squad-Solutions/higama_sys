import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { api, setCenterSlug, tokenKey, type Me } from "./api";

interface Ctx {
  user: Me | null; ready: boolean;
  login: (identifier: string, password: string) => Promise<Me>;
  signup: (d: { name: string; phone?: string; email?: string; password: string }) => Promise<Me>;
  logout: () => Promise<void>;
  setUser: (u: Me) => void;
}
const A = createContext<Ctx>(null as unknown as Ctx);
export const useAuth = () => useContext(A);

/** Where each role lands after signing in. */
export const homeFor = (u: Me | null) => (u?.role === "super_admin" ? "/platform" : u && u.role !== "customer" ? "/admin" : "/bookings");

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  // The center comes from the address (/c/<slug>/...). Each center keeps its own session.
  const slug = useLocation().pathname.match(/^\/c\/([^/]+)/)?.[1] ?? null;
  setCenterSlug(slug);

  useEffect(() => {
    setUser(null); setReady(false);
    const key = tokenKey();
    if (!localStorage.getItem(key)) { setReady(true); return; }
    let live = true;
    api.get<Me>("/me").then((r) => { if (live) setUser(r.data); }).catch(() => localStorage.removeItem(key)).finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [slug]);

  const accept = (d: { user: Me; token: string }) => { localStorage.setItem(tokenKey(), d.token); setUser(d.user); return d.user; };
  const login = useCallback(async (identifier: string, password: string) => accept((await api.post("/auth/login", { identifier, password })).data), []);
  const signup = useCallback(async (d: { name: string; phone?: string; email?: string; password: string }) =>
    accept((await api.post("/auth/register", { ...d, password_confirmation: d.password })).data), []);
  const logout = useCallback(async () => {
    try { await api.post("/logout"); } catch { /* token may already be gone */ }
    localStorage.removeItem(tokenKey()); setUser(null);
  }, []);
  return <A.Provider value={{ user, ready, login, signup, logout, setUser }}>{children}</A.Provider>;
}
