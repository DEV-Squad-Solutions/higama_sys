import Icon from "../ui/Icon";
import type { IconName } from "../ui/Icon";
import { useEffect, useRef, useState } from "react";
import type { Booking } from "../../types";
import { useCounter, Skeleton, Badge } from "./ui";
import type { AdminView, DashboardStats } from "./adminTypes";

// ──────────────────────────────────────────────────────────────
// 1. OVERVIEW
// ──────────────────────────────────────────────────────────────
export interface StatCardProps {
  icon: IconName;
  label: string;
  target: number | string;
  color: string;
  delay?: number;
  onClick?: () => void;
}
export function StatCard({
  icon,
  label,
  target,
  color,
  delay = 0,
  onClick,
}: StatCardProps) {
  const isNum = typeof target === "number";
  const val = useCounter(isNum ? (target as number) : 0);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(t);
  }, [delay]);

  return (
    <button
      ref={ref}
      onClick={onClick}
      style={{ transitionDelay: `${delay}ms` }}
      className={`
        group w-full text-right p-4 sm:p-5 rounded-2xl border border-line
        bg-white hover:border-brand-200
        transition-all duration-500 hover:-translate-y-1.5 active:scale-[.97]
        ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}
      `}
    >
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl mb-3 transition-transform duration-300 group-hover:scale-110"
        style={{ background: `${color}18`, border: `1px solid ${color}30` }}
      >
        <Icon name={icon} />
      </div>
      <div
        className="text-2xl font-black mb-0.5 tabular-nums"
        style={{ color }}
      >
        {isNum ? val.toLocaleString() : target}
      </div>
      <div className="text-[11px] text-gray-500">{label}</div>
    </button>
  );
}

export default function OverviewView({
  stats,
  bookings,
  loading,
  onNav,
}: {
  stats: DashboardStats;
  bookings: Booking[];
  loading: boolean;
  onNav: (v: AdminView) => void;
}) {
  // guard: the API may return a non-array (error page, wrapped object, null)
  const safeBookings: Booking[] = Array.isArray(bookings) ? bookings : [];

  const cards = [
    {
      icon: "bookings" as IconName,
      label: "إجمالي الحجوزات",
      target: stats.totalBookings,
      color: "#00C9A7",
      nav: "bookings" as AdminView,
    },
    {
      icon: "pending" as IconName,
      label: "قيد الانتظار",
      target: stats.pendingBookings,
      color: "#F5A623",
      nav: "bookings" as AdminView,
    },
    {
      icon: "confirmed" as IconName,
      label: "مؤكدة",
      target: stats.confirmedBookings,
      color: "#3B82F6",
      nav: "bookings" as AdminView,
    },
    {
      icon: "done" as IconName,
      label: "مكتملة",
      target: stats.completedBookings,
      color: "#64748B",
      nav: "bookings" as AdminView,
    },
    {
      icon: "users" as IconName,
      label: "العملاء",
      target: stats.totalUsers,
      color: "#A855F7",
      nav: "users" as AdminView,
    },
    {
      icon: "revenue" as IconName,
      label: "الإيرادات",
      target: `${(stats.totalRevenue ?? 0).toLocaleString()}ج.م`,
      color: "#F5A623",
      nav: "bookings" as AdminView,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg sm:text-xl font-black text-ink">نظرة عامة</h2>
        <p className="text-xs text-gray-500 mt-1">ملخص النشاط الكلي</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        {loading
          ? Array(6)
              .fill(0)
              .map((_, i) => <Skeleton key={i} cls="h-28" />)
          : cards.map((c, i) => (
              <StatCard
                key={c.label}
                icon={c.icon}
                label={c.label}
                target={c.target}
                color={c.color}
                delay={i * 80}
                onClick={() => onNav(c.nav)}
              />
            ))}
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm sm:text-base font-bold text-ink">
            أحدث الحجوزات
          </h3>
          <button
            onClick={() => onNav("bookings")}
            className="text-xs text-emerald-400 hover:underline transition-colors"
          >
            عرض الكل
          </button>
        </div>
        {loading ? (
          <Skeleton cls="h-52" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full text-sm text-right min-w-[420px]">
              <thead>
                <tr className="bg-soft text-xs text-gray-500">
                  {["العميل", "الخدمة", "الموعد", "الحالة"].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {safeBookings.slice(0, 6).map((b, i) => (
                  <tr
                    key={b.id}
                    style={{ animationDelay: `${i * 40}ms` }}
                    className="border-t border-line hover:bg-soft transition-colors animate-[fadeIn_.4s_ease_both]"
                  >
                    <td className="px-4 py-3 font-semibold text-ink text-sm">
                      {b.user?.name ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs">
                      {b.therapy_session?.name_ar ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                      {b.appointment_date}
                      <br />
                      {b.appointment_time?.slice(0, 5)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={b.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
