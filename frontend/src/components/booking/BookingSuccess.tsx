import Icon from "../ui/Icon";
import { useTranslation } from "react-i18next";
import { isArabic } from "../../i18n";
import type { Booking } from "../../types";

interface BookingSuccessProps {
  booking: Booking | null;
  onNewBooking: () => void;
  onViewBookings: () => void;
}

export function BookingSuccess({ booking, onNewBooking, onViewBookings }: BookingSuccessProps) {
  const { t, i18n } = useTranslation();
  const isAr = isArabic(i18n.language);
  const session = booking?.therapy_session;
  const sessionName = session ? ((isAr ? session.name_ar : session.name) || session.name_ar) : undefined;

  const rows = [
    { label: t("booking.success.service"), val: sessionName },
    { label: t("booking.success.date"),    val: booking?.appointment_date ? String(booking.appointment_date).slice(0, 10) : undefined },
    { label: t("booking.success.time"),    val: booking?.appointment_start ? String(booking.appointment_start).slice(0, 5) : undefined },
    { label: t("booking.success.status"),  val: t("booking.success.statusValue") },
  ];
  return (
    <div className="flex flex-col items-center text-center py-10 px-4 space-y-6">
      <div className="w-24 h-24 rounded-full bg-brand-500/15 border-2 border-brand-500 flex items-center justify-center text-5xl animate-bounce">
        <Icon name="confirmed" />
      </div>
      <div>
        <h2 className="text-2xl font-black text-ink dark:text-inkinv mb-2">{t("booking.success.title")}</h2>
        <p className="text-muted dark:text-mutedd text-sm leading-relaxed">{t("booking.success.subtitle")}</p>
      </div>
      <div className="bg-soft dark:bg-softd border border-brand-500/30 rounded-2xl px-8 py-5 w-full max-w-xs">
        <p className="text-xs text-muted dark:text-mutedd mb-1">{t("booking.success.bookingRef")}</p>
        <p className="text-3xl font-black tracking-widest text-brand-700 dark:text-brand-300">{booking?.booking_ref}</p>
      </div>
      <div className="w-full max-w-xs space-y-2 text-sm">
        {rows.map(r => (
          <div key={r.label} className="flex justify-between py-2 border-b border-line dark:border-lined">
            <span className="text-muted dark:text-mutedd">{r.label}</span>
            <span className="text-ink dark:text-inkinv font-semibold">{r.val ?? "—"}</span>
          </div>
        ))}
      </div>
      <div className="flex gap-3 w-full max-w-xs pt-2">
        <button onClick={onNewBooking}
          className="flex-1 py-3 rounded-xl border border-line dark:border-lined text-sm text-muted dark:text-mutedd hover:border-brand-500/50 hover:text-ink dark:hover:text-inkinv transition-all">
          {t("booking.success.newBooking")}
        </button>
        <button onClick={onViewBookings}
          className="er-btn flex-1 py-3 rounded-xl font-bold text-sm">
          {t("booking.success.myBookings")}
        </button>
      </div>
    </div>
  );
}
