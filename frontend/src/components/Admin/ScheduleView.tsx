import Icon from "../ui/Icon";
import { useState, useEffect } from "react";
import api, { extractError } from "../../api/axios";
import { DAYS_AR } from "./adminTypes";
import type { WorkSchedule, BlockedSlot } from "./adminTypes";
import { Skeleton } from "./ui";

// ──────────────────────────────────────────────────────────────
// 6. SCHEDULE
// ──────────────────────────────────────────────────────────────
export default function ScheduleView({
  toast,
}: {
  toast: (m: string, t: "ok" | "err") => void;
}) {
  const [schedule, setSchedule] = useState<WorkSchedule[]>(
    Array.from({ length: 7 }, (_, i) => ({
      day_of_week: i,
      start_time: "08:00",
      end_time: "20:00",
      slot_duration: 60,
      is_active: i < 5,
    })),
  );
  const [blocked, setBlocked] = useState<BlockedSlot[]>([]);
  const [previewDate, setPreviewDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [previewSlots, setPreviewSlots] = useState<any[]>([]);
  const [loadingPrev, setLoadingPrev] = useState(false);
  const [saving, setSaving] = useState(false);
  const [blockDate, setBlockDate] = useState("");
  const [blockTime, setBlockTime] = useState("");
  const [blockNote, setBlockNote] = useState("");
  const [blocking, setBlocking] = useState(false);

  useEffect(() => {
    api
      .get<WorkSchedule[]>("/admin/work-schedule")
      .then((r) => {
        if (r.data.length) setSchedule(r.data);
      })
      .catch(() => {});
    api
      .get<BlockedSlot[]>("/admin/blocked-slots")
      .then((r) => setBlocked(r.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!previewDate) return;
    setLoadingPrev(true);
    api
      .get("/slots", { params: { date: previewDate } })
      .then((r) => {
        setPreviewSlots(Array.isArray(r.data.slots) ? r.data.slots : []);
      })
      .catch(() => setPreviewSlots([]))
      .finally(() => setLoadingPrev(false));
  }, [previewDate]);

  const updateDay = <K extends keyof WorkSchedule>(
    day: number,
    field: K,
    val: WorkSchedule[K],
  ) =>
    setSchedule((s) =>
      s.map((d) => (d.day_of_week === day ? { ...d, [field]: val } : d)),
    );

  const save = async () => {
    setSaving(true);
    try {
      await api.put("/admin/work-schedule", { schedules: schedule });
      toast("تم حفظ جدول العمل", "ok");
    } catch (e) {
      toast(extractError(e), "err");
    } finally {
      setSaving(false);
    }
  };

  const block = async () => {
    if (!blockDate) return;
    setBlocking(true);
    try {
      const { data } = await api.post<BlockedSlot>("/admin/blocked-slots", {
        date: blockDate,
        start_time: blockTime || null,
        reason: blockNote || null,
      });
      setBlocked((p) => [...p, data]);
      setBlockDate("");
      setBlockTime("");
      setBlockNote("");
      toast("تم التعطيل", "ok");
    } catch (e) {
      toast(extractError(e), "err");
    } finally {
      setBlocking(false);
    }
  };

  const unblock = async (id: number) => {
    try {
      await api.delete(`/admin/blocked-slots/${id}`);
      setBlocked((p) => p.filter((b) => b.id !== id));
      toast("تم إعادة الموعد", "ok");
    } catch (e) {
      toast(extractError(e), "err");
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-lg sm:text-xl font-black text-ink">
        جدول العمل والمواعيد
      </h2>

      <div className="bg-white border border-line rounded-2xl p-4 sm:p-6">
        <h3 className="text-sm font-bold text-ink mb-4">
          <Icon name="bookings" /> أوقات العمل الأسبوعية
        </h3>
        <div className="space-y-2.5">
          {schedule.map((day) => (
            <div
              key={day.day_of_week}
              className={`rounded-xl border p-3 transition-all duration-300
                ${day.is_active ? "border-linestrong bg-soft" : "border-line opacity-50"}`}
            >
              <div className="sm:hidden">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        updateDay(day.day_of_week, "is_active", !day.is_active)
                      }
                      className={`relative w-9 h-[18px] rounded-full transition-all ${day.is_active ? "bg-emerald-500" : "bg-soft"}`}
                    >
                      <span
                        className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow transition-all ${day.is_active ? "right-0.5" : "left-0.5"}`}
                      />
                    </button>
                    <span className="text-sm font-semibold text-ink">
                      {DAYS_AR[day.day_of_week]}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${day.is_active ? "text-emerald-400 bg-emerald-500/15 border-emerald-500/30" : "text-gray-600 bg-page border-line"}`}
                  >
                    {day.is_active ? "عمل" : "إجازة"}
                  </span>
                </div>
                {day.is_active && (
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="time"
                      value={day.start_time}
                      onChange={(e) =>
                        updateDay(day.day_of_week, "start_time", e.target.value)
                      }
                      className="bg-page border border-linestrong rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-emerald-500/60"
                    />
                    <input
                      type="time"
                      value={day.end_time}
                      onChange={(e) =>
                        updateDay(day.day_of_week, "end_time", e.target.value)
                      }
                      className="bg-page border border-linestrong rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-emerald-500/60"
                    />
                    <select
                      value={day.slot_duration}
                      onChange={(e) =>
                        updateDay(
                          day.day_of_week,
                          "slot_duration",
                          +e.target.value,
                        )
                      }
                      className="bg-page border border-linestrong rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none"
                    >
                      {[30, 45, 60, 90].map((d) => (
                        <option key={d} value={d}>
                          {d} د
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <div className="hidden sm:grid grid-cols-12 gap-2 items-center">
                <div className="col-span-3 flex items-center gap-2.5">
                  <button
                    onClick={() =>
                      updateDay(day.day_of_week, "is_active", !day.is_active)
                    }
                    className={`relative w-10 h-5 rounded-full transition-all flex-shrink-0 ${day.is_active ? "bg-emerald-500" : "bg-soft"}`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${day.is_active ? "right-0.5" : "left-0.5"}`}
                    />
                  </button>
                  <span className="text-sm font-semibold text-ink">
                    {DAYS_AR[day.day_of_week]}
                  </span>
                </div>
                <div className="col-span-3">
                  <input
                    type="time"
                    value={day.start_time}
                    disabled={!day.is_active}
                    onChange={(e) =>
                      updateDay(day.day_of_week, "start_time", e.target.value)
                    }
                    className="w-full bg-page border border-linestrong rounded-xl px-3 py-2 text-sm text-ink focus:outline-none focus:border-emerald-500/60 disabled:cursor-not-allowed"
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="time"
                    value={day.end_time}
                    disabled={!day.is_active}
                    onChange={(e) =>
                      updateDay(day.day_of_week, "end_time", e.target.value)
                    }
                    className="w-full bg-page border border-linestrong rounded-xl px-3 py-2 text-sm text-ink focus:outline-none focus:border-emerald-500/60 disabled:cursor-not-allowed"
                  />
                </div>
                <div className="col-span-3">
                  <select
                    value={day.slot_duration}
                    disabled={!day.is_active}
                    onChange={(e) =>
                      updateDay(
                        day.day_of_week,
                        "slot_duration",
                        +e.target.value,
                      )
                    }
                    className="w-full bg-page border border-linestrong rounded-xl px-3 py-2 text-sm text-ink focus:outline-none disabled:cursor-not-allowed"
                  >
                    {[30, 45, 60, 90].map((d) => (
                      <option key={d} value={d}>
                        {d} دقيقة
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>
        <button
          onClick={save}
          disabled={saving}
          className="mt-4 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-bold text-sm disabled:opacity-60 hover:-translate-y-0.5 active:scale-95 transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2"
        >
          {saving ? (
            <>
              <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              حفظ...
            </>
          ) : (
            <><Icon name="save" /> حفظ الجدول</>
          )}
        </button>
      </div>

      <div className="bg-white border border-line rounded-2xl p-4 sm:p-6">
        <h3 className="text-sm font-bold text-ink mb-4">
          <Icon name="view" /> معاينة مواعيد يوم
        </h3>
        <div className="flex items-center gap-3 mb-4">
          <input
            type="date"
            value={previewDate}
            onChange={(e) => setPreviewDate(e.target.value)}
            className="bg-page border border-linestrong rounded-xl px-3 py-2 text-sm text-ink focus:outline-none focus:border-emerald-500/60"
          />
        </div>
        {loadingPrev ? (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
            {Array(8)
              .fill(0)
              .map((_, i) => (
                <Skeleton key={i} cls="h-10" />
              ))}
          </div>
        ) : previewSlots.length === 0 ? (
          <div className="text-center py-8 text-gray-500 text-sm bg-soft rounded-xl border border-line">
            لا توجد مواعيد — يوم إجازة أو غير محدد في الجدول
          </div>
        ) : (
          <>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {previewSlots.map((slot, i) => (
                <div
                  key={i}
                  className={`text-xs px-2 py-2 rounded-lg border text-center ${
                    slot.is_available
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                      : "bg-red-500/10 border-red-500/20 text-red-400"
                  }`}
                >
                  {slot.start_time} - {slot.end_time}
                </div>
              ))}
            </div>
            <div className="flex gap-4 mt-3 text-xs text-gray-600">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-500/30 inline-block" />
                متاح
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-red-500/20 inline-block" />
                محجوز
              </span>
            </div>
          </>
        )}
      </div>

      <div className="bg-white border border-line rounded-2xl p-4 sm:p-6">
        <h3 className="text-sm font-bold text-ink mb-4">
          <Icon name="cancel" /> تعطيل وقت أو يوم
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          {[
            {
              label: "التاريخ *",
              type: "date",
              val: blockDate,
              set: setBlockDate,
            },
            {
              label: "الوقت (فارغ = يوم كامل)",
              type: "time",
              val: blockTime,
              set: setBlockTime,
            },
            { label: "السبب", type: "text", val: blockNote, set: setBlockNote },
          ].map((f) => (
            <div key={f.label}>
              <div className="text-xs text-gray-500 mb-1.5">{f.label}</div>
              <input
                type={f.type}
                value={f.val}
                onChange={(e) => f.set(e.target.value)}
                className="w-full bg-page border border-linestrong rounded-xl px-3 py-2.5 text-sm text-ink"
              />
            </div>
          ))}
        </div>
        <button
          onClick={block}
          disabled={blocking || !blockDate}
          className="px-5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 font-bold text-sm"
        >
          <Icon name="cancel" /> تعطيل
        </button>
        {blocked.length > 0 && (
          <div className="space-y-2 mt-4">
            {blocked.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between bg-red-500/8 border border-red-500/15 rounded-xl px-3 py-2.5"
              >
                <div className="text-xs text-gray-500">
                  {b.date} {b.start_time && ` ${b.start_time}`}
                  {b.reason && (
                    <span className="text-gray-600"> — {b.reason}</span>
                  )}
                </div>
                <button
                  onClick={() => unblock(b.id)}
                  className="text-xs text-gray-500 hover:text-emerald-400 transition-colors"
                >
                  إعادة
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

