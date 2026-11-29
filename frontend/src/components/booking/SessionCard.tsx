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
            ? "border-brand-500 bg-brand-500/10 ring-1 ring-brand-500/40"
            : "border-line dark:border-lined bg-soft dark:bg-softd hover:border-brand-500/50 hover:bg-soft dark:hover:bg-trackd"
        }`}
    >
      <div className="flex items-start gap-4">
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0 overflow-hidden
          ${
            selected
              ? "bg-brand-500/20 border border-brand-500/40"
              : "bg-[#E9F0F5] dark:bg-trackd border border-line dark:border-lined"
          }`}
        >
          {session.icon ? (
            <img
              src={session.icon_url}
              alt={name}
              className="w-full h-full rounded-xl object-cover"
            />
          ) : (
            <span className="text-2xl font-bold text-brand-700 dark:text-brand-300">
              {String(name).slice(0, 1).toUpperCase()}
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="font-bold text-ink dark:text-inkinv text-sm">
              {name}
            </span>
            {selected && (
              <span className="text-brand-700 dark:text-brand-300 text-xs font-bold border border-brand-500/40 bg-brand-500/10 px-2 py-0.5 rounded-full">
                {t("booking.sessionCard.selected")}
              </span>
            )}
          </div>
          <p className="text-muted dark:text-mutedd text-xs leading-relaxed mb-3 text-justify">
            {session.description}
          </p>
          <div className="flex items-center gap-3">
            <span className="text-brand-700 dark:text-brand-300 font-bold text-base">
              {session.price} <span className="text-xs font-normal">{t("common.currency")}</span>
            </span>
            <span className="text-faint text-xs">·</span>
            <span className="text-muted dark:text-mutedd text-xs">
              ⏱ {session.duration_minutes} {t("services.minutes")}
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}
