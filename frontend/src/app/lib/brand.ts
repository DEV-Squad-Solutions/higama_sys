import { useSyncExternalStore } from "react";

export interface Theme { preset?: string; color?: string; bg?: string; navy?: string }
export type Mode = "auto" | "light" | "dark";

const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (h: string, o: string, t: number) => "#" + hexRgb(h).map((v, i) => Math.round(v + (hexRgb(o)[i] - v) * t).toString(16).padStart(2, "0")).join("");
const VARS = ["--primary", "--focus", "--cta", "--cta-hover", "--accent", "--accent-hover", "--green", "--lime", "--accent-soft", "--bg", "--navy", "--surface", "--surface-2", "--line", "--text", "--text-muted", "--on-accent", "--shadow", "--shadow-sm", "--ok", "--ok-soft", "--warn", "--warn-soft", "--danger", "--danger-soft"];
const DEFAULT_TEAL = "#1D4E89";
const HEX = /^#[0-9a-fA-F]{6}$/;
const KEY = "er_mode";

let theme: Theme | null = null;
let mode: Mode = (() => { try { const m = localStorage.getItem(KEY); return m === "light" || m === "dark" ? m : "auto"; } catch { return "auto"; } })();
const subs = new Set<() => void>();
const mq = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

export const effectiveMode = (): "light" | "dark" => (mode === "auto" ? (mq?.matches ? "dark" : "light") : mode);

function render() {
  const root = document.documentElement, r = root.style;
  VARS.forEach((k) => r.removeProperty(k));
  const dark = effectiveMode() === "dark";
  root.dataset.mode = dark ? "dark" : "light";
  root.style.colorScheme = dark ? "dark" : "light";
  const c = theme?.color && HEX.test(theme.color) ? theme.color : DEFAULT_TEAL;
  const custom = c.toUpperCase() !== DEFAULT_TEAL || !!theme?.bg;
  if (!dark) {
    if (!custom) return;                       // the original teal look stays exactly as designed
    const bg = theme?.bg && HEX.test(theme.bg) ? theme.bg : "#F3F6F6";
    const navy = theme?.navy && HEX.test(theme.navy) ? theme.navy : "#1F2A36";
    r.setProperty("--primary", c); r.setProperty("--focus", c); r.setProperty("--navy", navy); r.setProperty("--bg", bg);
    r.setProperty("--surface-2", mix(bg, c, 0.08)); r.setProperty("--line", mix(bg, c, 0.17));
    r.setProperty("--cta", mix(c, "#000000", 0.06)); r.setProperty("--cta-hover", mix(c, "#000000", 0.25));
    r.setProperty("--accent-hover", mix(c, "#FFFFFF", 0.15)); r.setProperty("--green", mix(c, "#FFFFFF", 0.18));
    r.setProperty("--lime", mix(c, "#FFFFFF", 0.45)); r.setProperty("--accent-soft", mix(c, "#FFFFFF", 0.88));
    return;
  }
  // Night: a near-black tinted with the brand, light text, the brand lifted where it is used as text, kept dark where white text sits on it.
  const bg = mix(c, "#07090B", 0.9), surface = mix(bg, "#FFFFFF", 0.06), up = mix(c, "#FFFFFF", 0.42);
  const set = (k: string, v: string) => r.setProperty(k, v);
  set("--bg", bg); set("--surface", surface); set("--surface-2", mix(bg, "#FFFFFF", 0.12)); set("--line", mix(bg, "#FFFFFF", 0.2));
  set("--text", "#EDF2F3"); set("--text-muted", "#A9B6BC"); set("--navy", "#F2F6F7");
  set("--primary", up); set("--focus", up); set("--accent", c); set("--cta", c); set("--cta-hover", mix(c, "#FFFFFF", 0.12)); set("--accent-hover", mix(c, "#FFFFFF", 0.12));
  set("--on-accent", "#FFFFFF"); set("--green", mix(c, "#FFFFFF", 0.3)); set("--lime", mix(c, "#FFFFFF", 0.5)); set("--accent-soft", mix(bg, c, 0.3));
  set("--shadow", "0 10px 30px rgba(0,0,0,.45)"); set("--shadow-sm", "0 2px 8px rgba(0,0,0,.35)");
  set("--ok", "#7DD6A0"); set("--ok-soft", "rgba(125,214,160,.14)"); set("--warn", "#F2C46B"); set("--warn-soft", "rgba(242,196,107,.14)");
  set("--danger", "#FF8D84"); set("--danger-soft", "rgba(255,141,132,.14)");
}

const emit = () => subs.forEach((f) => f());
mq?.addEventListener?.("change", () => { if (mode === "auto") { render(); emit(); } });

/** The center's chosen look (set by the super admin). Re-applied whenever the day/night mode changes. */
export function applyBrand(t?: Theme | string | null) {
  theme = typeof t === "string" ? { color: t } : t || null;
  render(); emit();
}
export function setMode(m: Mode) {
  mode = m;
  try { if (m === "auto") localStorage.removeItem(KEY); else localStorage.setItem(KEY, m); } catch { /* private mode: keep it for this visit only */ }
  render(); emit();
}
export const getMode = () => mode;
/** React hook: [chosen mode, what is showing now]. */
export function useMode(): [Mode, "light" | "dark"] {
  const m = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => mode + "|" + effectiveMode());
  const [a, b] = m.split("|") as [Mode, "light" | "dark"];
  return [a, b];
}
if (typeof document !== "undefined") render();
