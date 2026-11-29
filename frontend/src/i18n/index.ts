import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./locales/ar";
import en from "./locales/en";

export const LANGUAGE_STORAGE_KEY = "lang";

export type AppLanguage = "ar" | "en";

export function isArabic(lng: string): boolean {
  return lng.startsWith("ar");
}

export function applyLanguageDirection(lng: string): void {
  const arabic = isArabic(lng);
  document.documentElement.lang = arabic ? "ar" : "en";
  document.documentElement.dir = arabic ? "rtl" : "ltr";
}

const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
const initial: AppLanguage = saved === "en" || saved === "ar" ? saved : "ar";

i18n.use(initReactI18next).init({
  resources: {
    ar: { translation: ar },
    en: { translation: en },
  },
  lng: initial,
  fallbackLng: "ar",
  interpolation: { escapeValue: false },
});

applyLanguageDirection(initial);

i18n.on("languageChanged", (lng) => {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, lng);
  applyLanguageDirection(lng);
});

export default i18n;
