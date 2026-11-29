import React, { useEffect, useState } from "react";
import { Check, Moon, Sun, X, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  ACCENT_THEMES,
  DEFAULT_THEME,
  applyThemeColor,
  applyThemeMode,
  getThemeColor,
  getThemeMode,
  resetTheme,
  type ThemeMode,
} from "../../theme";

interface Props {
  open: boolean;
  onClose: () => void;
}

const ThemeSettings: React.FC<Props> = ({ open, onClose }) => {
  const { t } = useTranslation();
  const [color, setColor] = useState(getThemeColor());
  const [mode, setMode] = useState<ThemeMode>(getThemeMode());

  useEffect(() => {
    if (!open) return;
    setColor(getThemeColor());
    setMode(getThemeMode());
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const pick = (id: string) => {
    applyThemeColor(id);
    setColor(id);
  };
  const setModeTo = (m: ThemeMode) => {
    applyThemeMode(m);
    setMode(m);
  };
  const reset = () => {
    resetTheme();
    setColor(DEFAULT_THEME);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t("theme.title")}
    >
      <div
        className="er-card w-full max-w-md rounded-2xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg er-ink">{t("theme.title")}</h3>
          <button
            onClick={onClose}
            aria-label={t("theme.close")}
            className="p-1.5 rounded-lg er-muted hover:bg-soft dark:hover:bg-softd"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-sm font-bold er-ink mb-2">{t("theme.mode")}</p>
        <div className="grid grid-cols-2 gap-2 mb-5">
          {(["light", "dark"] as ThemeMode[]).map((m) => (
            <button
              key={m}
              onClick={() => setModeTo(m)}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-bold transition-colors ${
                mode === m
                  ? "border-brand-500 bg-brand-500/10 er-accent"
                  : "er-soft er-muted"
              }`}
            >
              {m === "light" ? <Sun size={16} /> : <Moon size={16} />}
              {t(m === "light" ? "theme.light" : "theme.dark")}
            </button>
          ))}
        </div>

        <p className="text-sm font-bold er-ink mb-2">{t("theme.color")}</p>
        <div className="grid grid-cols-2 gap-2 mb-5">
          {ACCENT_THEMES.map((th) => (
            <button
              key={th.id}
              onClick={() => pick(th.id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border text-sm transition-colors ${
                color === th.id
                  ? "border-brand-500 bg-brand-500/10 er-ink font-bold"
                  : "er-soft er-muted"
              }`}
            >
              <span
                className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center"
                style={{ background: th.swatch }}
              >
                {color === th.id && <Check size={12} className="text-white" />}
              </span>
              {t(`theme.palettes.${th.id}`)}
            </button>
          ))}
        </div>

        <button
          onClick={reset}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl er-soft er-muted text-sm font-bold hover:text-brand-700"
        >
          <RotateCcw size={15} />
          {t("theme.reset")}
        </button>
      </div>
    </div>
  );
};

export default ThemeSettings;
