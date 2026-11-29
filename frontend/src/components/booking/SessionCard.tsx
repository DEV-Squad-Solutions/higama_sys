import { useTranslation } from "react-i18next";
import { isArabic } from "../../i18n";

export function SessionCard({ session, selected, onSelect }: { session: any; selected: boolean; onSelect: (s: any) => void }) {
  const { t, i18n } = useTranslation();
  const isAr = isArabic(i18n.language);
  const name = (isAr ? session.name_ar : session.name) || session.name_ar;

  return (
    <button
      type="button"
      onClick={() => onSelect(session)}
      className={`w-full text-start p-5 rounded-2xl border transition-all duration-200 group
        ${
          selected
            ? "border-[#3A77B5] bg-[#3A77B5]/10 ring-1 ring-[#3A77B5]/40"
            : "border-[#DEE9F5] dark:border-[#143C75] bg-[#F2F7FC] dark:bg-[#0F2E5C] hover:border-[#3A77B5]/50 hover:bg-[#E9F0F9] dark:hover:bg-[#13305A]"
        }`}
    >
      <div className="flex items-start gap-4">
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0 overflow-hidden
          ${
            selected
              ? "bg-[#3A77B5]/20 border border-[#3A77B5]/40"
              : "bg-[#E9F0F5] dark:bg-[#13305A] border border-[#DEE9F5] dark:border-[#143C75]"
          }`}
        >
          {session.icon ? (
            <img
              src={session.icon_url}
              alt={name}
              className="w-full h-full rounded-xl object-cover"
            />
          ) : (
            <span className="text-2xl font-bold text-[#184890] dark:text-[#6E9CD2]">
              {String(name).slice(0, 1).toUpperCase()}
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="font-bold text-[#0E2A56] dark:text-[#E8F0FB] text-sm">
              {name}
            </span>
            {selected && (
              <span className="text-[#184890] dark:text-[#6E9CD2] text-xs font-bold border border-[#3A77B5]/40 bg-[#3A77B5]/10 px-2 py-0.5 rounded-full">
                {t("booking.sessionCard.selected")}
              </span>
            )}
          </div>
          <p className="text-[#5A6A85] dark:text-[#9DB6D6] text-xs leading-relaxed mb-3 text-justify">
            {session.description}
          </p>
          <div className="flex items-center gap-3">
            <span className="text-[#184890] dark:text-[#6E9CD2] font-bold text-base">
              {session.price} <span className="text-xs font-normal">{t("common.currency")}</span>
            </span>
            <span className="text-[#6B7F9E] text-xs">·</span>
            <span className="text-[#5A6A85] dark:text-[#9DB6D6] text-xs">
              ⏱ {session.duration_minutes} {t("services.minutes")}
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}
