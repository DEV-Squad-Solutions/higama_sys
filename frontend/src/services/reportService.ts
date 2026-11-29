import api from "../api/axios";

export interface ReportRangeParams {
  from?: string;
  to?: string;
}

export interface DayPoint {
  date: string;
  bookings: number;
  revenue: number;
}

export interface TopService {
  id: number;
  name: string;
  name_ar: string;
  bookings: number;
  revenue: number;
}

export interface OverviewResponse {
  range: { from: string; to: string };
  totals: {
    bookings: number;
    by_status: Record<string, number>;
    expected_revenue: number;
    new_users: number;
    consultations: { total: number; answered: number };
  };
  bookings_per_day: DayPoint[];
  top_services: TopService[];
}

export interface ReportBooking {
  id: number;
  booking_ref: string;
  appointment_date: string;
  appointment_start: string;
  appointment_end: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  user: { id: number; name: string; phone: string | null } | null;
  therapy_session: { id: number; name: string; name_ar: string; price: number } | null;
}

export interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
}

export interface BookingFilters extends ReportRangeParams {
  status?: string;
  therapy_session_id?: number;
  page?: number;
  per_page?: number;
}

export const reportService = {
  overview: (params: ReportRangeParams) =>
    api.get<OverviewResponse>("/admin/reports/overview", { params }),

  bookings: (params: BookingFilters) =>
    api.get<Paginated<ReportBooking>>("/admin/reports/bookings", { params }),

  exportBookings: async (params: BookingFilters): Promise<void> => {
    const res = await api.get("/admin/reports/bookings/export", {
      params,
      responseType: "blob",
    });
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bookings_${params.from ?? ""}_${params.to ?? ""}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
