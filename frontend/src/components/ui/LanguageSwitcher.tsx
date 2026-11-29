import React from "react";
import { Globe } from "lucide-react";
import { useTranslation } from "react-i18next";

const LanguageSwitcher: React.FC = () => {
  const { i18n, t } = useTranslation();
  const next = i18n.language.startsWith("ar") ? "en" : "ar";

  return (
    <button
      onClick={() => i18n.changeLanguage(next)}
      aria-label={t("nav.toggleLanguage")}
      title={t("nav.toggleLanguage")}
      className="flex items-center gap-1.5 p-2 rounded-lg border border-line dark:border-lined text-muted dark:text-mutedd hover:text-brand-700 dark:hover:text-brand-300 hover:border-brand-500/50 transition-colors"
    >
      <Globe size={18} />
      <span className="text-xs font-bold">{t("nav.toggleLanguage")}</span>
    </button>
  );
};

export default LanguageSwitcher;
