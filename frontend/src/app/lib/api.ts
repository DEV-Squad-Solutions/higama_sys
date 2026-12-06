import axios, { AxiosError } from "axios";

const baseURL = import.meta.env.VITE_API_URL || "/v2/api";
export const api = axios.create({ baseURL, headers: { Accept: "application/json" } });

let centerSlug: string | null = null;
export const setCenterSlug = (s: string | null) => { centerSlug = s; };
export const getCenterSlug = () => centerSlug;

/** One sign-in per center: a session made in one center is never sent to another. */
export const tokenKey = () => `er_token:${centerSlug || "_"}`;
/** A super admin's session works in every center; everyone else has one session per center. */
export const authToken = (): string | null => localStorage.getItem(tokenKey()) || (localStorage.getItem("er_super") === "1" ? localStorage.getItem("er_token:_") : null);
export const GUEST_KEY = "er_guest_tokens";

api.interceptors.request.use((cfg) => {
  const t = authToken();
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  if (centerSlug) cfg.headers["X-Center"] = centerSlug;
  return cfg;
});

/** The guest tokens this browser holds, per center. A guest sees only bookings made from this browser. */
export const guestToken = (): string | null => {
  try { return (JSON.parse(localStorage.getItem(GUEST_KEY) || "{}") as Record<string, string>)[centerSlug || "_"] || null; } catch { return null; }
};
export const saveGuestToken = (t: string) => {
  let m: Record<string, string> = {};
  try { m = JSON.parse(localStorage.getItem(GUEST_KEY) || "{}"); } catch { /* ignore */ }
  m[centerSlug || "_"] = t;
  localStorage.setItem(GUEST_KEY, JSON.stringify(m));
};

export const errorText = (err: unknown): string => {
  const e = err as AxiosError<{ message?: string; errors?: Record<string, string[]> }>;
  const first = e.response?.data?.errors && Object.values(e.response.data.errors)[0]?.[0];
  const raw = first || e.response?.data?.message || "";
  // A file check we run in the browser throws a plain Error with the message the customer should read.
  if (!raw && !e.response && err instanceof Error && err.message && !/Network Error|Failed to fetch|timeout/i.test(err.message)) return err.message;
  // A framework or database sentence is for developers: the customer gets a plain message instead.
  if (!raw || /No query results|App\\Models|SQLSTATE|could not be found|Call to |Undefined |Trying to /i.test(raw)) return "حصلت مشكلة غير متوقعة، جرّب تاني.";
  return raw;
};

export interface Center {
  id: number; slug: string; name: string; name_ar: string | null; tagline: string | null; description: string | null;
  phone: string | null; whatsapp: string | null; vodafone_number?: string | null; pay_mode?: "full" | "fixed"; pay_deposit?: number | string | null; payment_note?: string | null; email: string | null; address: string | null; city: string | null;
  lat: number | null; lng: number | null; map_url: string | null; logo_path: string | null;
  theme: { preset?: string; color?: string; bg?: string; navy?: string } | null; socials: { type: string; url: string; label?: string | null }[] | null; // eslint-disable-next-line @typescript-eslint/no-explicit-any
  content: Record<string, any> | null;
}
export interface Service {
  id: number; name: string; name_ar: string; name_en: string | null; description: string | null; description_en: string | null;
  duration_minutes: number; price: number; category: string | null; image_url: string | null; icon_url: string | null; sort_order: number;
}
export interface Me { id: number; name: string; email: string | null; phone: string | null; role: "super_admin" | "admin" | "staff" | "specialist" | "customer"; center_id: number | null; perms: string[] | null; bio?: string | null; avatar_url?: string | null; email_verified?: boolean; is_specialist?: boolean; age?: number | null; weight?: number | null }

/** Any 422 from the server is announced once; ErrorLayer shows it under the fields and as a banner. */
api.interceptors.response.use((r) => r, (err: AxiosError<{ message?: string; errors?: Record<string, string[]> }>) => {
  const d = err.response?.data;
  if (err.response?.status === 422 && d?.errors) window.dispatchEvent(new CustomEvent("er:errors", { detail: d.errors }));
  return Promise.reject(err);
});
