import type { IconName } from "../ui/Icon";
import type { BookingStatus } from "../../types";

// ─── Types ────────────────────────────────────────────────────
export type AdminView =
  | "overview"
  | "bookings"
  | "users"
  | "sessions"
  | "schedule"
  | "consultations"
  | "reports";

export interface WorkSchedule {
  id?: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration: number;
  is_active: boolean;
}
export interface BlockedSlot {
  id: number;
  date: string;
  start_time: string | null;
  reason: string | null;
}
export interface DashboardStats {
  totalBookings: number;
  pendingBookings: number;
  confirmedBookings: number;
  completedBookings: number;
  totalUsers: number;
  totalRevenue: number;
}
export type ConsultationStatus = "pending" | "ans" | "string";

export type Consultation = {
  id: number;
  user_id: number;
  type: "voice" | "chat" | "video";
  name: string;
  phone?: string | null;
  message?: string | null;
  status: ConsultationStatus;
  doctor_reply?: string | null;
  created_at: string;
};

// ─── Constants ────────────────────────────────────────────────
export const STATUS_CFG: Record<BookingStatus, { label: string; tw: string }> = {
  pending: {
    label: "انتظار",
    tw: "bg-amber-500/15  text-amber-400  border-amber-500/30",
  },
  confirmed: {
    label: "مؤكدة",
    tw: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  },
  completed: {
    label: "مكتملة",
    tw: "bg-slate-500/15  text-slate-400  border-slate-500/30",
  },
  cancelled: {
    label: "ملغاة",
    tw: "bg-red-500/15    text-red-400    border-red-500/30",
  },
};

export const DAYS_AR = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];
export const NAV: { id: AdminView; label: string; icon: IconName }[] = [
  { id: "overview", label: "عام", icon: "overview" },
  { id: "bookings", label: "حجوزات", icon: "bookings" },
  { id: "consultations", label: "استشارات", icon: "consultations" },
  { id: "users", label: "عملاء", icon: "users" },
  { id: "sessions", label: "خدمات", icon: "sessions" },
  { id: "schedule", label: "جدول", icon: "schedule" },
  { id: "reports", label: "تقارير", icon: "reports" },
];

