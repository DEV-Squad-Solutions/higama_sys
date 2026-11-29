// src/components/booking/SlotPicker.tsx
import { useState, useMemo, useEffect } from "react";
import api, { extractError } from "../../api/axios";
import { useTranslation } from "react-i18next";
import type { GeneratedSlot } from "../../types";

// ─── Language-aware date helpers ──────────────────────────────
type PeriodKey = "morning" | "noon" | "evening";

const PERIOD_ICONS: Record<PeriodKey, string> = {
  morning: "🌅",
  noon: "☀️",
  evening: "🌙",
};

const PERIOD_ORDER: PeriodKey[] = ["morning", "noon", "evening"];

const getPeriod = (time: string): PeriodKey => {
  const h = parseInt(time.slice(0, 2));
  if (h < 12) return "morning";
  if (h < 17) return "noon";
  return "evening";
};

const monthName = (y: number, m: number, locale: string) =>
  new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date(y, m, 1));

const dayName = (date: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "long" }).format(
    new Date(date + "T00:00:00"),
  );

const fullDate = (date: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(date + "T00:00:00"));

// Weekday short labels (Sunday first, matching Date.getDay()).
const weekdayShort = (locale: string) =>
  Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: "short" }).format(
      new Date(2024, 0, 7 + i),
    ),
  );

// ─── CalendarMini ─────────────────────────────────────────────
export function CalendarMini({
  selected,
  onChange,
}: {
  selected: string;
  onChange: (d: string) => void;
}) {
  const { i18n } = useTranslation();
  const locale = i18n.language === "ar" ? "ar-EG" : "en-US";
  const [view, setView] = useState(new Date());
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const y           = view.getFullYear();
  const m           = view.getMonth();
  const firstDay    = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const cells       = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const toKey = (d: number) =>
    `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  const isCurrentMonth =
    view.getMonth() === new Date().getMonth() &&
    view.getFullYear() === new Date().getFullYear();

  const navBtnClass =
    "w-8 h-8 rounded-xl bg-[#F2F7FC] dark:bg-[#0F2E5C] border border-[#DEE9F5] dark:border-[#143C75] text-[#6B7F9E] dark:text-[#7A93B8] " +
    "hover:text-[#184890] dark:hover:text-[#6E9CD2] hover:border-[#3A77B5]/40 hover:bg-[#3A77B5]/10 " +
    "transition-all active:scale-90 text-base leading-none disabled:opacity-30 disabled:cursor-not-allowed";

  return (
    <div className="er-card rounded-2xl p-4 select-none">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => setView(new Date(y, m + 1, 1))} className={navBtnClass}>›</button>

        <div className="text-center">
          <div className="text-sm font-bold text-[#0E2A56] dark:text-[#E8F0FB]">
            {monthName(y, m, locale)} {y}
          </div>
        </div>

        <button
          onClick={() => setView(new Date(y, m - 1, 1))}
          disabled={isCurrentMonth}
          className={navBtnClass}
        >‹</button>
      </div>

      {/* Day labels */}
      <div className="grid grid-cols-7 gap-1 mb-2">
        {weekdayShort(locale).map((d) => (
          <div key={d} className="text-center text-[10px] text-[#6B7F9E] dark:text-[#7A93B8] font-medium">{d}</div>
        ))}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (!day) return <div key={i} />;

          const date    = new Date(y, m, day);
          const isPast  = date < today;
          const key     = toKey(day);
          const isSel   = selected === key;
          const isToday = date.getTime() === today.getTime();

          return (
            <button
              key={i}
              disabled={isPast}
              onClick={() => onChange(key)}
              className={[
                "aspect-square rounded-xl text-xs font-medium transition-all duration-150 relative",
                isPast ? "text-[#C3CFE0] dark:text-[#3E4E68] cursor-not-allowed" : "cursor-pointer",
                isSel
                  ? "bg-gradient-to-br from-[#184890] to-[#3A77B5] text-white font-bold shadow-md shadow-[#184890]/30 scale-105"
                  : "",
                isToday && !isSel
                  ? "ring-1 ring-[#3A77B5]/50 text-[#184890] dark:text-[#6E9CD2] font-bold bg-[#3A77B5]/10"
                  : "",
                !isSel && !isPast && !isToday
                  ? "text-[#5A6A85] dark:text-[#9DB6D6] hover:bg-[#E9F0F9] dark:hover:bg-[#13305A] hover:text-[#0E2A56] dark:hover:text-[#E8F0FB] active:scale-95"
                  : "",
              ].join(" ")}
            >
              {day}
              {isToday && (
                <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#3A77B5]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Slot Button ──────────────────────────────────────────────
function SlotBtn({
  slot,
  selected,
  onSelect,
}: {
  slot: GeneratedSlot;
  selected: boolean;
  onSelect: (s: GeneratedSlot) => void;
}) {
  const { t } = useTranslation();
  const avail = slot.is_available;

  return (
    <button
      disabled={!avail}
      onClick={() => onSelect(slot)}
      className={[
        "relative flex flex-col items-center justify-center gap-0.5",
        "py-3 px-1 rounded-xl border text-xs font-semibold",
        "transition-all duration-200",
        // ── محدد ──
        selected
          ? "bg-gradient-to-br from-[#184890] to-[#3A77B5] border-[#3A77B5] text-white scale-[1.06] shadow-lg shadow-[#184890]/30 z-10"
          : "",
        // ── متاح ──
        avail && !selected
          ? "bg-[#F2F7FC] dark:bg-[#0F2E5C] border-[#DEE9F5] dark:border-[#143C75] text-[#0E2A56] dark:text-[#E8F0FB] cursor-pointer hover:border-[#3A77B5]/50 hover:bg-[#3A77B5]/10 hover:text-[#184890] dark:hover:text-[#6E9CD2] hover:scale-[1.03] active:scale-95"
          : "",
        // ── محجوز ──
        !avail
          ? "bg-red-500/5 border-red-500/15 text-red-400/40 cursor-not-allowed"
          : "",
      ].join(" ")}
    >
      {/* وقت البداية */}
      <span className={`text-[13px] leading-tight ${!avail ? "line-through" : ""}`}>
        {slot.start_time.slice(0, 5)}
      </span>

      {/* وقت النهاية أو "محجوز" */}
      <span className={`text-[9px] leading-tight ${
        selected ? "text-white/70" : avail ? "text-[#6B7F9E] dark:text-[#7A93B8]" : "text-red-400/40"
      }`}>
        {avail ? slot.end_time.slice(0, 5) : t("booking.slots.bookedTag")}
      </span>

      {/* ✓ badge */}
      {selected && (
        <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-white text-[#184890] rounded-full flex items-center justify-center text-[9px] font-black shadow">
          ✓
        </span>
      )}
    </button>
  );
}

// ─── Period Section ───────────────────────────────────────────
function PeriodGroup({
  period,
  slots,
  selectedSlot,
  onSelect,
}: {
  period: PeriodKey;
  slots: GeneratedSlot[];
  selectedSlot: GeneratedSlot | null;
  onSelect: (s: GeneratedSlot) => void;
}) {
  const { t } = useTranslation();
  const availableCount = slots.filter(s => s.is_available).length;

  return (
    <div>
      {/* Period label */}
      <div className="flex items-center gap-2 mb-2">
        <span className="text-base">{PERIOD_ICONS[period]}</span>
        <span className="text-xs font-bold text-[#5A6A85] dark:text-[#9DB6D6]">{t(`booking.slots.${period}`)}</span>
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
          availableCount > 0
            ? "text-[#184890] dark:text-[#6E9CD2] bg-[#3A77B5]/10 border-[#3A77B5]/25"
            : "text-[#6B7F9E] dark:text-[#7A93B8] bg-[#F2F7FC] dark:bg-[#0F2E5C] border-[#DEE9F5] dark:border-[#143C75]"
        }`}>
          {t("booking.slots.available", { count: availableCount })}
        </span>
        <div className="flex-1 h-px bg-[#E6EDF7] dark:bg-[#143C75]" />
      </div>

      {/* Slots grid */}
      <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
        {slots.map(s => (
          <SlotBtn
            key={s.start_time}
            slot={s}
            selected={
              selectedSlot?.start_time === s.start_time &&
              selectedSlot?.date === s.date
            }
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Legend ───────────────────────────────────────────────────
function Legend() {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-5 text-[11px] text-[#5A6A85] dark:text-[#9DB6D6]">
      {[
        { color: "bg-[#E9F0F9] dark:bg-[#13305A] border border-[#DEE9F5] dark:border-[#143C75]", label: t("booking.slots.legendAvailable") },
        { color: "bg-gradient-to-br from-[#184890] to-[#3A77B5]",                                label: t("booking.slots.legendSelected") },
        { color: "bg-red-500/15 border border-red-500/20",                                       label: t("booking.slots.legendBooked") },
      ].map(l => (
        <span key={l.label} className="flex items-center gap-1.5">
          <span className={`w-3 h-3 rounded-md inline-block flex-shrink-0 ${l.color}`} />
          {l.label}
        </span>
      ))}
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────
function SlotsSkeleton() {
  return (
    <div className="space-y-4">
      {[3, 4, 2].map((count, i) => (
        <div key={i}>
          <div className="h-4 w-20 rounded-lg bg-[#E6EDF7] dark:bg-[#13305A] animate-pulse mb-2" />
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
            {Array(count * 2).fill(0).map((_, j) => (
              <div
                key={j}
                className="h-14 rounded-xl bg-[#E6EDF7] dark:bg-[#13305A] animate-pulse"
                style={{ animationDelay: `${(i * count + j) * 50}ms` }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────
function EmptySlots({ date }: { date: string }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "ar" ? "ar-EG" : "en-US";
  return (
    <div className="text-center py-12 bg-[#F2F7FC] dark:bg-[#0F2E5C] border border-[#DEE9F5] dark:border-[#143C75] rounded-2xl">
      <div className="text-4xl mb-3">📭</div>
      <p className="text-[#0E2A56] dark:text-[#E8F0FB] text-sm font-bold mb-1">
        {dayName(date, locale)} — {t("booking.slots.noSlots")}
      </p>
      <p className="text-[#5A6A85] dark:text-[#9DB6D6] text-xs">{t("booking.slots.pickAnother")}</p>
    </div>
  );
}

// ─── Selected Summary ─────────────────────────────────────────
function SelectedSummary({ slot }: { slot: GeneratedSlot }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "ar" ? "ar-EG" : "en-US";

  return (
    <div className="flex items-center gap-3 bg-[#3A77B5]/10 border border-[#3A77B5]/30 rounded-2xl px-4 py-3">
      <div className="w-9 h-9 rounded-xl bg-[#3A77B5]/20 border border-[#3A77B5]/40 flex items-center justify-center text-lg flex-shrink-0">
        ✅
      </div>
      <div>
        <p className="text-xs text-[#184890] dark:text-[#6E9CD2]">{t("booking.slots.selectedTitle")}</p>
        <p className="text-sm font-bold text-[#0E2A56] dark:text-[#E8F0FB]">
          {fullDate(slot.date, locale)} — {slot.start_time.slice(0, 5)}
        </p>
      </div>
    </div>
  );
}

// ─── Main Export ──────────────────────────────────────────────
export interface SlotPickerProps {
  date: string;
  onDateChange: (d: string) => void;
  selectedSlot: GeneratedSlot | null;
  onSlotSelect: (s: GeneratedSlot) => void;
}

export function SlotPicker({
  date,
  onDateChange,
  selectedSlot,
  onSlotSelect,
}: SlotPickerProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "ar" ? "ar-EG" : "en-US";

  // ── جلب المواعيد من الـ API ──────────────────────────────
  const [slots,        setSlots]        = useState<GeneratedSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError,   setSlotsError]   = useState<string | null>(null);

  useEffect(() => {
    if (!date) { setSlots([]); return; }

    setLoadingSlots(true);
    setSlotsError(null);
    setSlots([]);

    api.get<{ slots: GeneratedSlot[] }>("/slots", { params: { date } })
      .then(res => setSlots(res.data.slots))
      .catch(err => setSlotsError(extractError(err)))
      .finally(() => setLoadingSlots(false));

  }, [date]); // ← يعيد الجلب كل ما تغير التاريخ

  // ── تقسيم المواعيد لـ صباح / ظهر / مساء ─────────────────
  const grouped = useMemo(() => {
    const map: Record<PeriodKey, GeneratedSlot[]> = {
      morning: [], noon: [], evening: [],
    };
    slots.forEach(s => map[getPeriod(s.start_time)].push(s));
    return map;
  }, [slots]);

  const available = slots.filter(s => s.is_available).length;
  const booked    = slots.filter(s => !s.is_available).length;

  return (
    <div className="space-y-5">

      {/* ── Calendar ── */}
      <CalendarMini selected={date} onChange={onDateChange} />

      {/* ── No date ── */}
      {!date && (
        <div className="text-center py-8 text-[#5A6A85] dark:text-[#9DB6D6] text-sm">
          {t("booking.slots.pickDate")}
        </div>
      )}

      {/* ── Slots panel ── */}
      {date && (
        <div className="space-y-4">

          {/* Sub-header */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#5A6A85] dark:text-[#9DB6D6]">
              {t("booking.slots.slotsOf")}{" "}
              <span className="text-[#0E2A56] dark:text-[#E8F0FB] font-semibold">
                {dayName(date, locale)}
              </span>
            </p>
            {!loadingSlots && slots.length > 0 && (
              <div className="flex gap-3 text-xs">
                <span className="text-[#184890] dark:text-[#6E9CD2] font-bold">{t("booking.slots.available", { count: available })}</span>
                {booked > 0 && (
                  <span className="text-red-400/60">{t("booking.slots.booked", { count: booked })}</span>
                )}
              </div>
            )}
          </div>

          {/* Loading */}
          {loadingSlots && <SlotsSkeleton />}

          {/* Error */}
          {!loadingSlots && slotsError && (
            <div className="flex items-center gap-3 bg-red-500/10 border border-red-500/25 rounded-2xl px-4 py-3 text-sm text-red-400">
              <span>⚠️</span>
              <span>{slotsError}</span>
              <button
                onClick={() => onDateChange(date)}
                className="mr-auto text-xs underline hover:no-underline"
              >{t("booking.slots.retry")}</button>
            </div>
          )}

          {/* Empty */}
          {!loadingSlots && !slotsError && slots.length === 0 && (
            <EmptySlots date={date} />
          )}

          {/* Grouped slots */}
          {!loadingSlots && slots.length > 0 && (
            <div className="space-y-5">
              {PERIOD_ORDER.map(period =>
                grouped[period].length > 0 ? (
                  <PeriodGroup
                    key={period}
                    period={period}
                    slots={grouped[period]}
                    selectedSlot={selectedSlot}
                    onSelect={onSlotSelect}
                  />
                ) : null
              )}
              <Legend />
            </div>
          )}

          {/* Selected summary */}
          {selectedSlot && <SelectedSummary slot={selectedSlot} />}

        </div>
      )}
    </div>
  );
}
