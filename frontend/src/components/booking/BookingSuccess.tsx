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
      <div className="w-24 h-24 rounded-full bg-[#3A77B5]/15 border-2 border-[#3A77B5] flex items-center justify-center text-5xl animate-bounce">
        ✅
      </div>
      <div>
        <h2 className="text-2xl font-black text-[#0E2A56] dark:text-[#E8F0FB] mb-2">{t("booking.success.title")}</h2>
        <p className="text-[#5A6A85] dark:text-[#9DB6D6] text-sm leading-relaxed">{t("booking.success.subtitle")}</p>
      </div>
      <div className="bg-[#F2F7FC] dark:bg-[#0F2E5C] border border-[#3A77B5]/30 rounded-2xl px-8 py-5 w-full max-w-xs">
        <p className="text-xs text-[#5A6A85] dark:text-[#9DB6D6] mb-1">{t("booking.success.bookingRef")}</p>
        <p className="text-3xl font-black tracking-widest text-[#184890] dark:text-[#6E9CD2]">{booking?.booking_ref}</p>
      </div>
      <div className="w-full max-w-xs space-y-2 text-sm">
        {rows.map(r => (
          <div key={r.label} className="flex justify-between py-2 border-b border-[#DEE9F5] dark:border-[#143C75]">
            <span className="text-[#5A6A85] dark:text-[#9DB6D6]">{r.label}</span>
            <span className="text-[#0E2A56] dark:text-[#E8F0FB] font-semibold">{r.val ?? "—"}</span>
          </div>
        ))}
      </div>
      <div className="flex gap-3 w-full max-w-xs pt-2">
        <button onClick={onNewBooking}
          className="flex-1 py-3 rounded-xl border border-[#DEE9F5] dark:border-[#143C75] text-sm text-[#5A6A85] dark:text-[#9DB6D6] hover:border-[#3A77B5]/50 hover:text-[#0E2A56] dark:hover:text-[#E8F0FB] transition-all">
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
