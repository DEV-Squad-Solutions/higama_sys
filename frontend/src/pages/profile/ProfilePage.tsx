import Icon from "../../components/ui/Icon";
import type { IconName } from "../../components/ui/Icon";
// src/pages/ProfilePage.tsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMyBookings } from "../../hooks/useBooking";
import { authService } from "../../services/api";
import { bookingService } from "../../services/api";
import type { Booking, BookingStatus, User } from "../../types";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";
import { isArabic } from "../../i18n";

// ─── Status config ────────────────────────────────────────────
const STATUS_STYLE: Record<BookingStatus, { color: string; bg: string; border: string }> = {
  pending:   { color: "#D99400", bg: "#F5A6231A", border: "#F5A62340" },
  confirmed: { color: "#2E7BC4", bg: "#3A77B51A", border: "#3A77B540" },
  completed: { color: "#7C8DA6", bg: "#7C8DA61A", border: "#7C8DA640" },
  cancelled: { color: "#E24B63", bg: "#FF4D6D1A", border: "#FF4D6D40" },
};

const SESSION_ICONS: Record<number, IconName> = { 1:"blood",2:"spa",3:"star",4:"run",5:"rehab",6:"mind" };

// ─── Edit Modal ───────────────────────────────────────────────
interface EditModalProps {
  booking: Booking;
  onClose: () => void;
  onSave: (id: number, notes: string) => Promise<void>;
}

function EditModal({ booking, onClose, onSave }: EditModalProps) {
  const { t, i18n } = useTranslation();
  const isAr = isArabic(i18n.language);
  const [notes, setNotes] = useState(booking.notes ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onSave(booking.id, notes);
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}>
      <div className="w-full max-w-md er-card rounded-3xl p-6 shadow-2xl"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-black text-ink dark:text-inkinv">{t("profile.editModal.title")}</h3>
          <button onClick={onClose}
            className="w-8 h-8 rounded-xl bg-soft dark:bg-softd border border-line dark:border-lined flex items-center justify-center text-faint dark:text-faintd hover:text-ink dark:hover:text-inkinv transition-colors">
            ×
          </button>
        </div>

        {/* Booking info (read-only) */}
        <div className="bg-soft dark:bg-softd border border-line dark:border-lined rounded-2xl p-4 mb-5 space-y-2">
          {[
            { label: t("profile.summary.service"), val: (isAr ? booking.therapy_session?.name_ar : booking.therapy_session?.name) ?? booking.therapy_session?.name_ar },
            { label: t("profile.summary.date"),    val: booking?.appointment_date ? String(booking.appointment_date).slice(0,10) : "" },
            { label: t("profile.summary.time"),    val: booking?.appointment_start ? String(booking.appointment_start).slice(0,5) : "" },
          ].map(r => (
            <div key={r.label} className="flex justify-between text-sm">
              <span className="text-muted dark:text-mutedd">{r.label}</span>
              <span className="text-ink dark:text-inkinv font-semibold">{r.val ?? "—"}</span>
            </div>
          ))}
        </div>

        {/* Editable notes */}
        <div className="mb-5">
          <label className="text-xs text-muted dark:text-mutedd mb-2 block">{t("profile.editModal.notesLabel")}</label>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={4}
            placeholder={t("profile.editModal.notesPlaceholder")}
            className="er-field resize-none" />
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-3 rounded-xl border border-line dark:border-lined text-sm text-muted dark:text-mutedd hover:text-ink dark:hover:text-inkinv hover:border-brand-500/40 transition-all">
            {t("profile.editModal.cancel")}
          </button>
          <button onClick={handleSave} disabled={saving}
            className="er-btn flex-1 py-3 rounded-xl text-sm disabled:opacity-60 disabled:cursor-not-allowed">
            {saving
              ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />{t("profile.editModal.saving")}</>
              : t("profile.editModal.save")
            }
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Change password ──────────────────────────────────────────
function ChangePasswordCard() {
  const { t } = useTranslation();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [conf, setConf] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async () => {
    setMsg(null);
    if (next !== conf) { setMsg({ ok: false, text: t("profile.password.mismatch") }); return; }
    setBusy(true);
    try {
      await authService.changePassword({ current_password: cur, password: next, password_confirmation: conf });
      setCur(""); setNext(""); setConf("");
      setMsg({ ok: true, text: t("profile.password.done") });
    } catch (e: any) {
      const errs = e?.response?.data?.errors ?? {};
      setMsg({ ok: false, text: errs.current_password ? t("profile.password.wrong") : errs.password ? t("profile.password.weak") : t("profile.password.failed") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="er-card rounded-3xl p-6 mb-6" id="change-password">
      <h3 className="text-lg font-black text-ink dark:text-inkinv mb-1">{t("profile.password.title")}</h3>
      <p className="text-xs text-muted dark:text-mutedd mb-4">{t("profile.password.hint")}</p>
      <div className="space-y-3">
        <div>
          <label className="text-xs text-muted dark:text-mutedd mb-1.5 block">{t("profile.password.current")}</label>
          <input type="password" autoComplete="current-password" value={cur} onChange={e => setCur(e.target.value)} className="er-field" />
        </div>
        <div>
          <label className="text-xs text-muted dark:text-mutedd mb-1.5 block">{t("profile.password.next")}</label>
          <input type="password" autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} className="er-field" />
        </div>
        <div>
          <label className="text-xs text-muted dark:text-mutedd mb-1.5 block">{t("profile.password.confirm")}</label>
          <input type="password" autoComplete="new-password" value={conf} onChange={e => setConf(e.target.value)} className="er-field" />
        </div>
        {msg && <p className={`text-xs ${msg.ok ? "text-green-600" : "text-red-400"}`} role="status">{msg.text}</p>}
        <button onClick={submit} disabled={busy || !cur || !next || !conf} className="er-btn w-full py-2.5 rounded-xl text-sm disabled:opacity-60">
          {busy ? t("profile.password.saving") : t("profile.password.save")}
        </button>
      </div>
    </div>
  );
}

// ─── Cancel Confirm Dialog ────────────────────────────────────
interface CancelDialogProps {
  booking: Booking;
  onClose: () => void;
  onConfirm: (id: number) => Promise<void>;
}

function CancelDialog({ booking, onClose, onConfirm }: CancelDialogProps) {
  const { t, i18n } = useTranslation();
  const isAr = isArabic(i18n.language);
  const [loading, setLoading] = useState(false);

  const handleConfirm = async () => {
    setLoading(true);
    await onConfirm(booking.id);
    setLoading(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}>
      <div className="w-full max-w-sm er-card rounded-3xl p-6 shadow-2xl border-red-500/20"
        onClick={e => e.stopPropagation()}>
        <div className="text-center mb-6">
          <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center text-3xl mx-auto mb-4">
            <Icon name="trash" />
          </div>
          <h3 className="text-lg font-black text-ink dark:text-inkinv mb-2">{t("profile.cancelDialog.title")}</h3>
          <p className="text-sm text-muted dark:text-mutedd leading-relaxed">
            {t("profile.cancelDialog.body", { name: (isAr ? booking.therapy_session?.name_ar : booking.therapy_session?.name) ?? booking.therapy_session?.name_ar })}<br />
            {t("profile.cancelDialog.warning")}
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-3 rounded-xl border border-line dark:border-lined text-sm text-muted dark:text-mutedd hover:text-ink dark:hover:text-inkinv hover:border-brand-500/40 transition-all">
            {t("profile.cancelDialog.back")}
          </button>
          <button onClick={handleConfirm} disabled={loading}
            className="flex-1 py-3 rounded-xl bg-gradient-to-l from-red-500 to-red-600 text-white font-bold text-sm hover:-translate-y-0.5 transition-all shadow-lg shadow-red-500/25 disabled:opacity-60 flex items-center justify-center gap-2">
            {loading
              ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />{t("profile.cancelDialog.cancelling")}</>
              : t("profile.cancelDialog.confirm")
            }
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Booking Card ─────────────────────────────────────────────
interface BookingCardProps {
  booking: Booking;
  onEdit: (b: Booking) => void;
  onCancel: (b: Booking) => void;
}

function BookingCard({ booking, onEdit, onCancel }: BookingCardProps) {
  const { t, i18n } = useTranslation();
  const isAr = isArabic(i18n.language);
  const status = STATUS_STYLE[booking.status];
  const icon   = SESSION_ICONS[booking.therapy_session_id] ?? "sessions";
  const canAct = booking.status === "pending" || booking.status === "confirmed";

  return (
    <div className="er-card rounded-2xl p-5 hover:border-brand-500/40 transition-all duration-200">
      <div className="flex items-start gap-4">
        {/* Icon */}
        <div className="w-12 h-12 rounded-xl bg-soft dark:bg-softd border border-line dark:border-lined flex items-center justify-center text-2xl flex-shrink-0">
          <Icon name={icon} />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-2">
            <span className="font-bold text-ink dark:text-inkinv text-sm leading-tight">
              {(isAr ? booking.therapy_session?.name_ar : booking.therapy_session?.name) ?? booking.therapy_session?.name_ar ?? "—"}
            </span>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full flex-shrink-0 border"
              style={{ color: status.color, background: status.bg, borderColor: status.border }}>
              {t(`profile.status.${booking.status}`)}
            </span>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted dark:text-mutedd mb-3">
            <span><Icon name="bookings" /> {booking?.appointment_date ? String(booking.appointment_date).slice(0,10) : "—"}</span>
            <span><Icon name="schedule" /> {booking?.appointment_start ? String(booking.appointment_start).slice(0,5) : "—"}</span>
            <span><Icon name="tag" /> {booking.booking_ref}</span>
          </div>

          {booking.notes && (
            <p className="text-xs text-muted dark:text-mutedd bg-soft dark:bg-softd rounded-xl px-3 py-2 mb-3 leading-relaxed line-clamp-2">
              <Icon name="chat" /> {booking.notes}
            </p>
          )}

          {/* Actions */}
          {canAct && (
            <div className="flex gap-2">
              <button onClick={() => onEdit(booking)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-soft dark:bg-softd border border-line dark:border-lined text-xs text-muted dark:text-mutedd hover:border-brand-500/40 hover:text-brand-700 dark:hover:text-brand-300 transition-all">
                {t("profile.card.edit")}
              </button>
              <button onClick={() => onCancel(booking)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-soft dark:bg-softd border border-line dark:border-lined text-xs text-muted dark:text-mutedd hover:border-red-500/40 hover:text-red-400 transition-all">
                {t("profile.card.cancel")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Profile Header ───────────────────────────────────────────

interface ProfileHeaderProps { user: User; onLogout: () => void; }

function ProfileHeader({ user, onLogout }: ProfileHeaderProps) 
{
  const { t, i18n } = useTranslation();
  const isAr = isArabic(i18n.language);
  const {  updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name,    setName]    = useState(user.name);
  const [phone,   setPhone]   = useState(user.phone ?? "");
  const [weight, setWeight] = useState(user.weight ?? "");
const [age, setAge] = useState(user.age ?? ""); 
const [loading, setLoading] = useState(false);
const [error, setError] = useState("");

const handleSave = async () => {
  try {
    setLoading(true);
    setError("");

    const payload = {
      name,
      phone,
      weight: weight ? Number(weight) : null,
      age: age ? Number(age) : null,
       
    };
    await updateProfile(payload);
    setEditing(false);
  } catch (err) {
    setError(t("profile.header.updateFail"));
  } finally {
    setLoading(false);
  }
};

  return (
    <div className="er-card rounded-3xl p-6 mb-6">
      <div className="flex items-start justify-between mb-5">
        <div className="flex items-center gap-4">
          {/* Avatar */}
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-700 to-brand-500 flex items-center justify-center text-2xl font-black text-white flex-shrink-0 shadow-lg shadow-brand-700/25">
            {user.name[0]}
          </div>
          <div>
            <h2 className="text-xl font-black text-ink dark:text-inkinv">{user.name}</h2>
            <p className="text-sm text-muted dark:text-mutedd mt-0.5">{user.email}</p>
            <span className="inline-block mt-1 text-xs font-bold px-2 py-0.5 rounded-full bg-brand-500/15 border border-brand-500/30 text-brand-700 dark:text-brand-300">
              {user.role === "admin" ? t("profile.header.admin") : user.role === "super_admin" ? t("profile.password.roles.super_admin") : user.role === "specialist" ? t("profile.password.roles.specialist") : t("profile.header.customer")}
            </span>
          </div>
        </div>
        <button onClick={onLogout}
          className="text-xs text-muted dark:text-mutedd hover:text-red-400 transition-colors border border-line dark:border-lined hover:border-red-500/30 rounded-xl px-3 py-1.5">
          {t("profile.header.logout")}
        </button>
      </div>

      {error && (
        <p className="text-xs text-red-400 mb-3"><Icon name="warning" /> {error}</p>
      )}

      {/* Editable fields */}
      {editing ? (
        <div className="space-y-3">
          <div>
            <label className="text-xs text-muted dark:text-mutedd mb-1.5 block">{t("profile.header.name")}</label>
            <input value={name} onChange={e => setName(e.target.value)}
              className="er-field" />
          </div>
          <div>
            <label className="text-xs text-muted dark:text-mutedd mb-1.5 block">{t("profile.header.phone")}</label>
            <input value={phone} onChange={e => setPhone(e.target.value)} type="tel"
              className="er-field" />
          </div>
          
          <div>
            <label className="text-xs text-muted dark:text-mutedd mb-1.5 block">{t("profile.header.weight")}</label>
            <input  type="number"
  value={weight}
  onChange={(e) => setWeight(e.target.value)}
              className="er-field" />
          </div>
          <div>
            <label className="text-xs text-muted dark:text-mutedd mb-1.5 block">{t("profile.header.age")}</label>
            <input  type="number"
  value={age}
  onChange={(e) => setAge(e.target.value)}
              className="er-field" />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={() => setEditing(false)}
              className="flex-1 py-2.5 rounded-xl border border-line dark:border-lined text-sm text-muted dark:text-mutedd hover:text-ink dark:hover:text-inkinv transition-all">
              {t("profile.header.cancel")}
            </button>
           <button
  onClick={handleSave}
  disabled={loading}
  className="er-btn flex-1 py-2.5 rounded-xl text-sm disabled:opacity-60"
>
  {loading ? t("profile.header.saving") : t("profile.header.save")}
</button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: t("profile.header.phone"),  val: user.phone ?? t("profile.header.notSet") },
            { label: t("profile.header.age"),    val: user.age   ?? t("profile.header.notSet") },
            { label: t("profile.header.joined"), val: new Date(user.created_at).toLocaleDateString(isAr ? "ar-EG" : "en-GB") },
            { label: t("profile.header.weight"), val: user.weight ? `${user.weight} ${t("profile.header.kg")}` : t("profile.header.notSet") },
          ].map(r => (
            <div key={r.label} className="bg-soft dark:bg-softd rounded-xl px-3 py-2.5">
              <div className="text-xs text-muted dark:text-mutedd mb-0.5">{r.label}</div>
              <div className="text-sm font-semibold text-ink dark:text-inkinv">{r.val}</div>
            </div>
          ))}
          <button onClick={() => setEditing(true)}
            className="col-span-2 py-2.5 rounded-xl border border-line dark:border-lined text-sm text-muted dark:text-mutedd hover:text-brand-700 dark:hover:text-brand-300 hover:border-brand-500/40 transition-all">
            {t("profile.header.editProfile")}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Bookings Stats ───────────────────────────────────────────
function BookingStats({ bookings }: { bookings: Booking[] }) {
  const { t } = useTranslation();
  const counts = bookings.reduce((acc, b) => {
    acc[b.status] = (acc[b.status] ?? 0) + 1;
    return acc;
  }, {} as Record<BookingStatus, number>);

  const stats = [
    { label: t("profile.stats.all"),       val: bookings.length,        color: "rgb(var(--c-brand-500))" },
    { label: t("profile.stats.pending"),   val: counts.pending   ?? 0,  color: "#D99400" },
    { label: t("profile.stats.confirmed"), val: counts.confirmed ?? 0,  color: "rgb(var(--c-brand-700))" },
    { label: t("profile.stats.completed"), val: counts.completed ?? 0,  color: "#7C8DA6" },
  ];

  return (
    <div className="grid grid-cols-4 gap-3 mb-6">
      {stats.map(s => (
        <div key={s.label} className="er-card rounded-2xl p-3 text-center">
          <div className="text-2xl font-black mb-0.5" style={{ color: s.color }}>{s.val}</div>
          <div className="text-xs text-muted dark:text-mutedd">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

// ─── Filter Tabs ──────────────────────────────────────────────
const FILTER_VALUES: (BookingStatus | "all")[] = ["all", "pending", "confirmed", "completed", "cancelled"];

// ─── MAIN PAGE ────────────────────────────────────────────────
export default function ProfilePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { bookings, loading, error, fetch, cancel } = useMyBookings();

  const [filter,       setFilter]       = useState<BookingStatus | "all">("all");
  const [editTarget,   setEditTarget]   = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [user,         setUser]         = useState<User | null>(null);

  // load user + bookings
  useEffect(() => {
    fetch();
    authService.me().then(r => setUser(r.data)).catch(() => navigate("/login"));
  }, []);

  // update booking notes
  const handleSaveEdit = async (id: number, notes: string) => {
    await bookingService.update(id, { notes } as Partial<Booking>);
    fetch(); // refresh
  };

  // cancel booking
  const handleConfirmCancel = async (id: number) => {
    await cancel(id);
  };

  const handleLogout = async () => {
    await authService.logout();
    localStorage.removeItem("token");
    navigate("/login");
  };

  const filtered = filter === "all"
    ? bookings
    : bookings.filter(b => b.status === filter);

  // ── Skeleton ────────────────────────────────────────────────
  if (loading && bookings.length === 0) {
    return (
      <div className="er-page p-4 pt-8">
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="h-48 rounded-3xl bg-track dark:bg-trackd animate-pulse" />
          <div className="grid grid-cols-4 gap-3">
            {Array(4).fill(0).map((_,i) => <div key={i} className="h-16 rounded-2xl bg-track dark:bg-trackd animate-pulse" />)}
          </div>
          {Array(3).fill(0).map((_,i) => <div key={i} className="h-28 rounded-2xl bg-track dark:bg-trackd animate-pulse" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="er-page p-4 pt-8">
      {/* bg orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-1/3 w-80 h-80 rounded-full bg-brand-500/8 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 w-64 h-64 rounded-full bg-brand-700/8 blur-3xl" />
      </div>

      <div className="relative max-w-2xl mx-auto">
        {/* Back button */}
        <button onClick={() => navigate("/")}
          className="flex items-center gap-2 text-sm text-muted dark:text-mutedd hover:text-ink dark:hover:text-inkinv transition-colors mb-6">
          {t("profile.backHome")}
        </button>

        {/* Profile header */}
        {user && <ProfileHeader user={user} onLogout={handleLogout} />}

        {user && <ChangePasswordCard />}

        {/* Booking stats */}
        <BookingStats bookings={bookings} />

        {/* Section header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-black text-ink dark:text-inkinv">{t("profile.myBookings")}</h3>
          <button onClick={() => navigate("/booking")}
            className="er-btn px-4 py-2 rounded-xl text-xs">
            {t("profile.newBooking")}
          </button>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-5">
          {FILTER_VALUES.map(value => (
            <button key={value} onClick={() => setFilter(value)}
              className={`flex-shrink-0 px-4 py-2 rounded-xl text-xs font-semibold border transition-all
                ${filter === value
                  ? "bg-brand-500/15 border-brand-500/50 text-brand-700 dark:text-brand-300"
                  : "bg-soft dark:bg-softd border-line dark:border-lined text-muted dark:text-mutedd hover:border-brand-500/50"}`}>
              {t(`profile.filters.${value}`)}
            </button>
          ))}
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-400 mb-4">
            <Icon name="warning" /> {error}
          </div>
        )}

        {/* Booking list */}
        {filtered.length === 0 ? (
          <div className="text-center py-16 bg-soft dark:bg-softd border border-line dark:border-lined rounded-3xl">
            <div className="text-4xl mb-3"><Icon name="empty" /></div>
            <p className="text-muted dark:text-mutedd text-sm">{t("profile.empty")}</p>
            <button onClick={() => navigate("/booking")}
              className="er-btn mt-4 px-6 py-2.5 rounded-xl text-sm">
              {t("profile.bookNow")}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(b => (
              <BookingCard key={b.id} booking={b}
                onEdit={setEditTarget}
                onCancel={setCancelTarget} />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      {editTarget && (
        <EditModal booking={editTarget}
          onClose={() => setEditTarget(null)}
          onSave={handleSaveEdit} />
      )}
      {cancelTarget && (
        <CancelDialog booking={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onConfirm={handleConfirmCancel} />
      )}
    </div>
  );
}
