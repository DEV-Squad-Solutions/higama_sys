// src/pages/AdminDashboard.tsx — V3 (split into components/Admin/*)
import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api, { extractError } from "../../api/axios";
import type { Booking, BookingStatus, User, TherapySession } from "../../types";
import { authService } from "../../services/api";
import ReportsView from "./reports/ReportsView";
import type { AdminView, Consultation, DashboardStats } from "../../components/Admin/adminTypes";
import { Toast } from "../../components/Admin/ui";
import OverviewView from "../../components/Admin/OverviewView";
import BookingsView from "../../components/Admin/BookingsView";
import UsersView from "../../components/Admin/UsersView";
import SessionsView from "../../components/Admin/SessionsView";
import ConsultationsView from "../../components/Admin/ConsultationsView";
import ScheduleView from "../../components/Admin/ScheduleView";
import { Sidebar, BottomNav, TopBar, useSidebarPin } from "../../components/Admin/AdminNav";

// ─── MAIN ─────────────────────────────────────────────────────
export default function AdminDashboard() {
  const navigate = useNavigate();
  const [pinned, togglePin] = useSidebarPin();
  const [view, setView] = useState<AdminView>("overview");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [consultations, setConsultations] = useState<any[]>([]);
  const [loadingC, setLoadingC] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [sessions, setSessions] = useState<TherapySession[]>([]);
  const [loadingB, setLoadingB] = useState(false);
  const [loadingU, setLoadingU] = useState(false);
  const [loadingS, setLoadingS] = useState(false);
  const [toast, setToast] = useState<{
    msg: string;
    type: "ok" | "err";
  } | null>(null);

  const showToast = useCallback((msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const fetchBookings = useCallback(async () => {
    setLoadingB(true);
    try {
      const { data } = await api.get<{ data: Booking[] }>("/bookings");
      setBookings(data.data);
    } catch (e) {
      showToast(extractError(e), "err");
    } finally {
      setLoadingB(false);
    }
  }, []);

  const fetchConsultations = useCallback(async () => {
    setLoadingC(true);
    try {
      const { data } = await api.get<Consultation[]>("/consultations");
      setConsultations(Array.isArray(data) ? data : []);
    } catch (e) {
      showToast(extractError(e), "err");
    } finally {
      setLoadingC(false);
    }
  }, [showToast]);

  const fetchUsers = useCallback(async () => {
    setLoadingU(true);
    try {
      const { data } = await api.get<{ data: User[] }>("/users");
      setUsers(data.data);
    } catch (e) {
      showToast(extractError(e), "err");
    } finally {
      setLoadingU(false);
    }
  }, []);

  const fetchSessions = useCallback(async () => {
    setLoadingS(true);
    try {
      const { data } = await api.get<TherapySession[]>("/all-sessions");
      setSessions(data);
    } catch (e) {
      showToast(extractError(e), "err");
    } finally {
      setLoadingS(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
    fetchUsers();
    fetchSessions();
    fetchConsultations();
  }, []);

  // ── Booking handlers ──
  const handleStatusChange = async (id: number, status: BookingStatus) => {
    try {
      await api.put(`/bookings/${id}`, { status });
      setBookings((p) => p.map((b) => (b.id === id ? { ...b, status } : b)));
      showToast("تم تحديث الحالة");
    } catch (e) {
      showToast(extractError(e), "err");
    }
  };

  const handleDeleteBooking = async (id: number) => {
    try {
      await api.delete(`/bookings/${id}`);
      setBookings((p) => p.filter((b) => b.id !== id));
      showToast("تم الحذف");
    } catch (e) {
      showToast(extractError(e), "err");
    }
  };

  const handleBulkDelete = async (ids: number[]) => {
    try {
      await Promise.all(ids.map((id) => api.delete(`/bookings/${id}`)));
      setBookings((p) => p.filter((b) => !ids.includes(b.id)));
      showToast(`تم حذف ${ids.length} حجز`);
    } catch (e) {
      showToast(extractError(e), "err");
    }
  };

  // ── Session handlers ──
  const handleToggleSession = async (id: number, is_active: boolean) => {
    try {
      await api.put(`/sessions/${id}`, { is_active });
      setSessions((p) => p.map((s) => (s.id === id ? { ...s, is_active } : s)));
      showToast(is_active ? "تم تفعيل الخدمة" : "تم إيقاف الخدمة");
    } catch (e) {
      showToast(extractError(e), "err");
    }
  };

  const handleDeleteSession = async (id: number) => {
    try {
      await api.delete(`/sessions/${id}`);
      setSessions((p) => p.filter((s) => s.id !== id));
      showToast("تم حذف الخدمة");
    } catch (e) {
      showToast(extractError(e), "err");
    }
  };

  const handleCreateSession = async (data: FormData) => {
    try {
      const res = await api.post<TherapySession>("/sessions", data);
      setSessions((p) => [...p, res.data]);
      showToast("تم إضافة الخدمة");
    } catch (e) {
      showToast(extractError(e), "err");
    }
  };

  const handleUpdateSession = async (id: number, data: FormData) => {
    try {
      // Use POST + _method=PUT for FormData (Laravel-style); switch to api.put if your server supports it
      const res = await api.post<TherapySession>(
        `/sessions/${id}?_method=PUT`,
        data,
      );
      setSessions((p) => p.map((s) => (s.id === id ? res.data : s)));
      showToast("تم تحديث الخدمة");
    } catch (e) {
      showToast(extractError(e), "err");
    }
  };

  // ── Consultation handlers ──
  const handleDeleteConsultation = async (id: number) => {
    try {
      await api.delete(`/consultations/${id}`);
      setConsultations((p) => p.filter((c) => c.id !== id));
      showToast("تم الحذف");
    } catch (e) {
      showToast(extractError(e), "err");
    }
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      /**/
    }
    localStorage.removeItem("token");
    navigate("/login");
  };

  const stats: DashboardStats = {
    totalBookings: bookings.length,
    pendingBookings: bookings.filter((b) => b.status === "pending").length,
    confirmedBookings: bookings.filter((b) => b.status === "confirmed").length,
    completedBookings: bookings.filter((b) => b.status === "completed").length,
    totalUsers: users.length,
    totalRevenue: bookings
      .filter((b) => b.status === "completed")
      .reduce((s, b) => s + (b.therapy_session?.price ?? 0), 0),
  };

  return (
    <div
      className="flex min-h-screen bg-track text-ink"
      dir="rtl"
      style={{ fontFamily: "'Tajawal','Cairo',sans-serif" }}
    >
      <style>{`
        @keyframes fadeDown { from { opacity:0; transform:translateY(-12px) } to { opacity:1; transform:translateY(0) } }
        @keyframes fadeIn   { from { opacity:0; transform:translateY(8px)  } to { opacity:1; transform:translateY(0) } }
      `}</style>

      {toast && <Toast msg={toast.msg} type={toast.type} />}

      <Sidebar view={view} onSelect={setView} onLogout={handleLogout} pinned={pinned} onTogglePin={togglePin} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar view={view} onLogout={handleLogout} />
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-6 overflow-y-auto">
          {view === "overview" && (
            <OverviewView
              stats={stats}
              bookings={bookings}
              loading={loadingB}
              onNav={setView}
            />
          )}
          {view === "bookings" && (
            <BookingsView
              bookings={bookings}
              loading={loadingB}
              onStatusChange={handleStatusChange}
              onDelete={handleDeleteBooking}
              onBulkDelete={handleBulkDelete}
            />
          )}
          {view === "users" && (
            <UsersView users={users} loading={loadingU} bookings={bookings} />
          )}
          {view === "sessions" && (
            <SessionsView
              sessions={sessions}
              loading={loadingS}
              onToggle={handleToggleSession}
              onDelete={handleDeleteSession}
              onCreate={handleCreateSession}
              onUpdate={handleUpdateSession}
            />
          )}
          {view === "schedule" && <ScheduleView toast={showToast} />}
          {view === "reports" && <ReportsView />}
          {view === "consultations" && (
            <ConsultationsView
              consultations={consultations}
              loading={loadingC}
              onReply={async (id, reply) => {
                try {
                  await api.put(`/consultations/${id}`, {
                    doctor_reply: reply,
                    status: "ans",
                  });
                  setConsultations((p) =>
                    p.map((c) =>
                      c.id === id
                        ? { ...c, doctor_reply: reply, status: "ans" }
                        : c,
                    ),
                  );
                  showToast("تم إرسال الرد");
                } catch (e) {
                  showToast(extractError(e), "err");
                }
              }}
              onDelete={handleDeleteConsultation}
            />
          )}
        </main>
      </div>

      <BottomNav view={view} onSelect={setView} />
    </div>
  );
}

