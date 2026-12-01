const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (h: string, o: string, t: number) => "#" + hexRgb(h).map((v, i) => Math.round(v + (hexRgb(o)[i] - v) * t).toString(16).padStart(2, "0")).join("");
const VARS = ["--primary", "--focus", "--cta", "--cta-hover", "--accent-hover", "--green", "--lime", "--accent-soft"];

/** One brand color per center; all other identity colors derive from it. */
export function applyBrand(hex?: string | null) {
  const r = document.documentElement.style;
  VARS.forEach((k) => r.removeProperty(k));
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex) || hex.toUpperCase() === "#0B7A83") return;
  r.setProperty("--primary", hex); r.setProperty("--focus", hex);
  r.setProperty("--cta", mix(hex, "#000000", 0.06)); r.setProperty("--cta-hover", mix(hex, "#000000", 0.25));
  r.setProperty("--accent-hover", mix(hex, "#FFFFFF", 0.15)); r.setProperty("--green", mix(hex, "#FFFFFF", 0.18));
  r.setProperty("--lime", mix(hex, "#FFFFFF", 0.45)); r.setProperty("--accent-soft", mix(hex, "#FFFFFF", 0.88));
}
