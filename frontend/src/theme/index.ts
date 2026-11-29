// ─── Theme system ────────────────────────────────────────────
// Accent palettes + light/dark mode, driven by CSS variables.
// Applied to <html data-theme="..."> + .dark; persisted in localStorage.

export type ThemeMode = "light" | "dark";

export interface AccentTheme {
  id: string;
  swatch: string; // preview dot color
}

export const THEME_COLOR_KEY = "theme-color";
export const THEME_MODE_KEY = "theme"; // "dark" | "light" (legacy key, kept)
export const DEFAULT_THEME = "corporate";

export const ACCENT_THEMES: AccentTheme[] = [
  { id: "corporate", swatch: "#184890" },
  { id: "teal",      swatch: "#0F766E" },
  { id: "indigo",    swatch: "#4338CA" },
  { id: "emerald",   swatch: "#047857" },
  { id: "maroon",    swatch: "#9F1239" },
  { id: "charcoal",  swatch: "#1E293B" },
];

export function getThemeColor(): string {
  try {
    return localStorage.getItem(THEME_COLOR_KEY) || DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function getThemeMode(): ThemeMode {
  try {
    return localStorage.getItem(THEME_MODE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyThemeColor(id: string): void {
  document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem(THEME_COLOR_KEY, id);
  } catch { /* ignore */ }
}

export function applyThemeMode(mode: ThemeMode): void {
  document.documentElement.classList.toggle("dark", mode === "dark");
  try {
    localStorage.setItem(THEME_MODE_KEY, mode);
  } catch { /* ignore */ }
  window.dispatchEvent(new Event("theme-change"));
}

export function resetTheme(): void {
  applyThemeColor(DEFAULT_THEME);
}
