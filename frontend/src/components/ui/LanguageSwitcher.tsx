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
      className="flex items-center gap-1.5 p-2 rounded-lg border border-[#DEE9F5] dark:border-[#143C75] text-[#5A6A85] dark:text-[#9DB6D6] hover:text-[#184890] dark:hover:text-[#6E9CD2] hover:border-[#3A77B5]/50 transition-colors"
    >
      <Globe size={18} />
      <span className="text-xs font-bold">{t("nav.toggleLanguage")}</span>
    </button>
  );
};

export default LanguageSwitcher;
