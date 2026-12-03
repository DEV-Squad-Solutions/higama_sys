import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { api, authToken, setCenterSlug, tokenKey, type Me } from "./api";

interface Ctx {
  user: Me | null; ready: boolean;
  login: (identifier: string, password: string) => Promise<Me>;
  signup: (d: { name: string; phone?: string; email?: string; password: string }) => Promise<OtpStart>;
  confirmOtp: (email: string, code: string) => Promise<Me>;
  resendOtp: (email: string) => Promise<{ wait: number; dev_code?: string }>;
  logout: () => Promise<void>;
  setUser: (u: Me) => void;
}
/** What the server returns when an email still has to be confirmed with a 6-digit code. */
export interface OtpStart { email: string; email_masked: string; wait: number; dev_code?: string }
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
    if (!authToken()) { setReady(true); return; }
    let live = true;
    api.get<Me>("/me").then((r) => { if (live) setUser(r.data); }).catch(() => localStorage.removeItem(key)).finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [slug]);

  const accept = (d: { user: Me; token: string }) => {
    localStorage.setItem(tokenKey(), d.token);
    if (d.user.role === "super_admin") { localStorage.setItem("er_token:_", d.token); localStorage.setItem("er_super", "1"); }   // one super admin session for every center
    setUser(d.user); return d.user;
  };
  const login = useCallback(async (identifier: string, password: string) => accept((await api.post("/auth/login", { identifier, password })).data), []);
  const signup = useCallback(async (d: { name: string; phone?: string; email?: string; password: string }) =>
    (await api.post<OtpStart>("/auth/register", { ...d, password_confirmation: d.password })).data, []);
  const confirmOtp = useCallback(async (email: string, code: string) => accept((await api.post("/auth/email/otp/confirm", { email, code })).data), []);
  const resendOtp = useCallback(async (email: string) => (await api.post<{ wait: number; dev_code?: string }>("/auth/email/otp/send", { email })).data, []);
  const logout = useCallback(async () => {
    try { await api.post("/logout"); } catch { /* token may already be gone */ }
    localStorage.removeItem(tokenKey()); localStorage.removeItem("er_token:_"); localStorage.removeItem("er_super"); setUser(null);
  }, []);
  return <A.Provider value={{ user, ready, login, signup, confirmOtp, resendOtp, logout, setUser }}>{children}</A.Provider>;
}
