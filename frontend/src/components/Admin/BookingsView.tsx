import Icon from "../ui/Icon";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { Booking, BookingStatus } from "../../types";
import { STATUS_CFG } from "./adminTypes";
import { Skeleton, Badge, ConfirmDialog } from "./ui";

// ──────────────────────────────────────────────────────────────
// 2. BOOKINGS
// ──────────────────────────────────────────────────────────────
export default function BookingsView({
  bookings,
  loading,
  onStatusChange,
  onDelete,
  onBulkDelete,
}: {
  bookings: Booking[];
  loading: boolean;
  onStatusChange: (id: number, s: BookingStatus) => void;
  onDelete: (id: number) => void;
  onBulkDelete: (ids: number[]) => void;
}) {
  const [filter, setFilter] = useState<BookingStatus | "all">("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [confirm, setConfirm] = useState<{ ids: number[] } | null>(null);

  const filtered = bookings
    .filter((b) => filter === "all" || b.status === filter)
    .filter(
      (b) =>
        !q ||
        b.user?.name?.toLowerCase().includes(q.toLowerCase()) ||
        b.booking_ref.toLowerCase().includes(q.toLowerCase()),
    );

  const deletable = (s: BookingStatus) =>
    s === "completed" || s === "cancelled";

  const toggleSelect = (id: number) =>
    setSelected((p) => {
      const n = new Set(p);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const selectAll = () => {
    const all = filtered.filter((b) => deletable(b.status)).map((b) => b.id);
    setSelected(new Set(all));
  };

  const handleBulk = () => {
    const ids = [...selected];
    if (!ids.length) return;
    setConfirm({ ids });
  };

  return (
    <div className="space-y-5">
      {confirm && (
        <ConfirmDialog
          title={`حذف ${confirm.ids.length} حجز؟`}
          body="سيتم حذف الحجوزات المكتملة/الملغاة نهائياً. لا يمكن التراجع."
          onConfirm={() => {
            onBulkDelete(confirm.ids);
            setSelected(new Set());
            setConfirm(null);
          }}
          onCancel={() => setConfirm(null)}
        />
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-lg sm:text-xl font-black text-ink">الحجوزات</h2>
        {selected.size > 0 && (
          <button
            onClick={handleBulk}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 font-bold text-xs hover:bg-red-500/25 transition-all active:scale-95 animate-[fadeIn_.2s_ease]"
          >
            <Icon name="trash" /> حذف {selected.size} محدد
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="بحث بالاسم أو رقم الحجز..."
          className="bg-white border border-linestrong rounded-xl px-4 py-2 text-sm text-ink placeholder-gray-600 focus:outline-none focus:border-emerald-500/60 w-full sm:w-56 transition-colors"
        />
        <div className="flex gap-2 flex-wrap">
          {(
            ["all", "pending", "confirmed", "completed", "cancelled"] as const
          ).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-2 rounded-xl text-[11px] sm:text-xs font-bold border transition-all active:scale-95
                ${
                  filter === f
                    ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-400"
                    : "bg-page border-linestrong text-gray-400 hover:border-brand-200"
                }`}
            >
              {f === "all" ? "الكل" : STATUS_CFG[f].label}
            </button>
          ))}
        </div>
        <button
          onClick={selectAll}
          className="text-xs text-gray-500 hover:text-amber-400 underline transition-colors self-center"
        >
          تحديد المحذوفة
        </button>
      </div>

      {loading ? (
        <Skeleton cls="h-64" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full text-sm text-right min-w-[600px]">
            <thead>
              <tr className="bg-soft text-xs text-gray-500">
                <th className="px-4 py-3 w-8" />
                {[
                  "رقم الحجز",
                  "العميل",
                  "الخدمة",
                  "الموعد",
                  "الحالة",
                  "تغيير",
                  "",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 font-semibold whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="text-center py-12 text-gray-500 text-sm"
                  >
                    لا توجد نتائج
                  </td>
                </tr>
              ) : (
                filtered.map((b, i) => {
                  const canDel = deletable(b.status);
                  const isSel = selected.has(b.id);
                  return (
                    <tr
                      key={b.id}
                      style={{ animationDelay: `${i * 30}ms` }}
                      className={`border-t border-line transition-colors animate-[fadeIn_.35s_ease_both]
                        ${isSel ? "bg-red-500/8" : "hover:bg-soft"}`}
                    >
                      <td className="px-4 py-3">
                        {canDel && (
                          <input
                            type="checkbox"
                            checked={isSel}
                            onChange={() => toggleSelect(b.id)}
                            className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                          />
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-500">
                        {b.booking_ref}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-ink text-sm">
                          {b.user?.name ?? "—"}
                        </div>
                        <div className="text-xs text-gray-500">
                          {b.user?.phone ?? ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-300 text-xs whitespace-nowrap">
                        {b.therapy_session?.name_ar ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                        {b.appointment_date?.slice(0, 10)}
                        <br />
                        {b.appointment_start?.slice(0, 5)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge status={b.status} />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={b.status}
                          onChange={(e) =>
                            onStatusChange(
                              b.id,
                              e.target.value as BookingStatus,
                            )
                          }
                          className="bg-page border border-linestrong rounded-lg px-2 py-1.5 text-xs text-gray-300 focus:outline-none focus:border-emerald-500/60 cursor-pointer transition-colors"
                        >
                          {(Object.keys(STATUS_CFG) as BookingStatus[]).map(
                            (s) => (
                              <option key={s} value={s}>
                                {STATUS_CFG[s].label}
                              </option>
                            ),
                          )}
                        </select>
                      </td>
                      <td className="flex gap-2 items-center justify-center px-4 py-3">
                        {canDel && (
                          <button
                            onClick={() => setConfirm({ ids: [b.id] })}
                            className="text-xs text-gray-600 hover:text-red-400 transition-colors"
                          >
                            <Icon name="trash" />
                          </button>
                        )}
                        |
                        {
                          <Link
                            to={`/admin/bookings/${b.id}`}
                            className="text-xs text-gray-600 hover:text-amber-400 transition-colors"
                          >
                            <Icon name="view" />
                          </Link>
                        }
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

