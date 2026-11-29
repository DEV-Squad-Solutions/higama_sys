import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import {
  reportService,
  type OverviewResponse,
  type ReportBooking,
  type Paginated,
} from "../../../services/reportService";
import api from "../../../api/axios";
import BarChart from "../../../components/Admin/charts/BarChart";
import DonutChart from "../../../components/Admin/charts/DonutChart";
import { extractError } from "../../../api/axios";

const STATUS_COLORS: Record<string, string> = {
  pending: "#F59E0B",
  confirmed: "rgb(var(--c-brand-500))",
  completed: "#10B981",
  cancelled: "#EF4444",
};

interface SessionOption {
  id: number;
  name: string;
  name_ar: string;
}

function toISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = "",
}) => (
  <div
    className={`rounded-2xl border border-line dark:border-lined bg-white dark:bg-cardd shadow-soft p-5 ${className}`}
  >
    {children}
  </div>
);

const ReportsView: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language.startsWith("ar");

  const [to, setTo] = useState(() => toISO(new Date()));
  const [from, setFrom] = useState(() =>
    toISO(new Date(Date.now() - 29 * 86400000))
  );

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  const [bookings, setBookings] = useState<Paginated<ReportBooking> | null>(
    null
  );
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [serviceFilter, setServiceFilter] = useState("");
  const [page, setPage] = useState(1);

  const [services, setServices] = useState<SessionOption[]>([]);
  const [exporting, setExporting] = useState(false);

  const numberFmt = useMemo(
    () => new Intl.NumberFormat(isAr ? "ar-EG" : "en-US"),
    [isAr]
  );
  const moneyFmt = useMemo(
    () =>
      new Intl.NumberFormat(isAr ? "ar-EG" : "en-US", {
        maximumFractionDigits: 0,
      }),
    [isAr]
  );

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    setOverviewError(null);
    try {
      const { data } = await reportService.overview({ from, to });
      setOverview(data);
    } catch (e) {
      setOverviewError(extractError(e));
    } finally {
      setLoadingOverview(false);
    }
  }, [from, to]);

  const loadBookings = useCallback(async () => {
    setLoadingBookings(true);
    try {
      const { data } = await reportService.bookings({
        from,
        to,
        page,
        status: statusFilter || undefined,
        therapy_session_id: serviceFilter ? Number(serviceFilter) : undefined,
      });
      setBookings(data);
    } catch {
      setBookings(null);
    } finally {
      setLoadingBookings(false);
    }
  }, [from, to, page, statusFilter, serviceFilter]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    api
      .get("/all-sessions")
      .then(({ data }) => setServices(Array.isArray(data) ? data : []))
      .catch(() => setServices([]));
  }, []);

  const preset = (days: number) => {
    setPage(1);
    setTo(toISO(new Date()));
    setFrom(toISO(new Date(Date.now() - (days - 1) * 86400000)));
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await reportService.exportBookings({
        from,
        to,
        status: statusFilter || undefined,
        therapy_session_id: serviceFilter ? Number(serviceFilter) : undefined,
      });
    } finally {
      setExporting(false);
    }
  };

  const totals = overview?.totals;
  const completionRate =
    totals && totals.bookings > 0
      ? Math.round(
          ((totals.by_status.completed ?? 0) / totals.bookings) * 100
        )
      : 0;

  const statusData = totals
    ? Object.entries(totals.by_status).map(([status, value]) => ({
        label: t(`reports.statuses.${status}` as const),
        value,
        color: STATUS_COLORS[status] ?? "rgb(var(--c-brand-300))",
      }))
    : [];

  const dayLabel = (iso: string) => iso.slice(5); // MM-DD

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Header + range controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-2xl font-black text-ink dark:text-inkinv">
          {t("reports.title")}
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => preset(d)}
              className="px-3 py-1.5 text-xs font-bold rounded-lg border border-line dark:border-lined text-muted dark:text-mutedd hover:border-brand-500/50 hover:text-brand-700 dark:hover:text-brand-300 transition-colors"
            >
              {t(`reports.last${d}Days` as const)}
            </button>
          ))}
          <label className="text-xs text-muted dark:text-mutedd flex items-center gap-1">
            {t("reports.from")}
            <input
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                setPage(1);
                setFrom(e.target.value);
              }}
              className="rounded-lg border border-line dark:border-lined bg-white dark:bg-paged px-2 py-1.5 text-xs text-ink dark:text-inkinv"
            />
          </label>
          <label className="text-xs text-muted dark:text-mutedd flex items-center gap-1">
            {t("reports.to")}
            <input
              type="date"
              value={to}
              min={from}
              onChange={(e) => {
                setPage(1);
                setTo(e.target.value);
              }}
              className="rounded-lg border border-line dark:border-lined bg-white dark:bg-paged px-2 py-1.5 text-xs text-ink dark:text-inkinv"
            />
          </label>
        </div>
      </div>

      {overviewError && (
        <Card className="border-red-300 dark:border-red-500/40">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-red-500">{overviewError}</span>
            <button
              onClick={loadOverview}
              className="px-3 py-1.5 text-xs font-bold rounded-lg bg-brand-700 text-white"
            >
              {t("common.retry")}
            </button>
          </div>
        </Card>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: t("reports.totalBookings"),
            value: totals ? numberFmt.format(totals.bookings) : "—",
          },
          {
            label: t("reports.expectedRevenue"),
            value: totals
              ? `${moneyFmt.format(totals.expected_revenue)} ${t("common.currency")}`
              : "—",
            hint: t("reports.expectedRevenueHint"),
          },
          {
            label: t("reports.newUsers"),
            value: totals ? numberFmt.format(totals.new_users) : "—",
          },
          {
            label: t("reports.completionRate"),
            value: totals ? `${numberFmt.format(completionRate)}%` : "—",
          },
        ].map((c, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.3 }}
          >
            <Card>
              <div className="text-xs font-bold text-muted dark:text-mutedd">
                {c.label}
              </div>
              <div className="mt-2 text-2xl font-black text-ink dark:text-inkinv">
                {loadingOverview ? (
                  <span className="inline-block h-7 w-16 rounded bg-page dark:bg-softd animate-pulse" />
                ) : (
                  c.value
                )}
              </div>
              {c.hint && (
                <div className="mt-1 text-[10px] text-muted/70 dark:text-mutedd/70">
                  {c.hint}
                </div>
              )}
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <h3 className="mb-4 text-sm font-black text-ink dark:text-inkinv">
            {t("reports.bookingsPerDay")}
          </h3>
          <BarChart
            data={(overview?.bookings_per_day ?? []).map((d) => ({
              label: dayLabel(d.date),
              value: d.bookings,
            }))}
            emptyText={t("reports.noData")}
            formatValue={(v) => numberFmt.format(v)}
          />
        </Card>

        <Card>
          <h3 className="mb-4 text-sm font-black text-ink dark:text-inkinv">
            {t("reports.byStatus")}
          </h3>
          <DonutChart data={statusData} emptyText={t("reports.noData")} />
        </Card>

        <Card>
          <h3 className="mb-4 text-sm font-black text-ink dark:text-inkinv">
            {t("reports.revenuePerDay")}
          </h3>
          <BarChart
            color="#10B981"
            data={(overview?.bookings_per_day ?? []).map((d) => ({
              label: dayLabel(d.date),
              value: d.revenue,
            }))}
            emptyText={t("reports.noData")}
            formatValue={(v) => moneyFmt.format(v)}
          />
        </Card>

        <Card>
          <h3 className="mb-4 text-sm font-black text-ink dark:text-inkinv">
            {t("reports.topServices")}
          </h3>
          {overview && overview.top_services.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-sm text-muted dark:text-mutedd">
              {t("reports.noData")}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-start text-xs text-muted dark:text-mutedd border-b border-line dark:border-lined">
                  <th className="py-2 text-start font-bold">{t("reports.service")}</th>
                  <th className="py-2 text-start font-bold">{t("reports.bookings")}</th>
                  <th className="py-2 text-start font-bold">{t("reports.revenue")}</th>
                </tr>
              </thead>
              <tbody>
                {(overview?.top_services ?? []).map((s) => (
                  <tr
                    key={s.id}
                    className="border-b border-page dark:border-softd last:border-0"
                  >
                    <td className="py-2.5 text-ink dark:text-inkinv font-semibold">
                      {isAr ? s.name_ar : s.name}
                    </td>
                    <td className="py-2.5 text-muted dark:text-mutedd">
                      {numberFmt.format(s.bookings)}
                    </td>
                    <td className="py-2.5 text-muted dark:text-mutedd">
                      {moneyFmt.format(s.revenue)} {t("common.currency")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      {/* Detailed bookings */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-black text-ink dark:text-inkinv">
            {t("reports.detailsTitle")}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="rounded-lg border border-line dark:border-lined bg-white dark:bg-paged px-2 py-1.5 text-xs text-ink dark:text-inkinv"
            >
              <option value="">{t("reports.filterByStatus")}</option>
              {["pending", "confirmed", "completed", "cancelled"].map((s) => (
                <option key={s} value={s}>
                  {t(`reports.statuses.${s}` as const)}
                </option>
              ))}
            </select>
            <select
              value={serviceFilter}
              onChange={(e) => {
                setPage(1);
                setServiceFilter(e.target.value);
              }}
              className="rounded-lg border border-line dark:border-lined bg-white dark:bg-paged px-2 py-1.5 text-xs text-ink dark:text-inkinv"
            >
              <option value="">{t("reports.filterByService")}</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {isAr ? s.name_ar : s.name}
                </option>
              ))}
            </select>
            <button
              onClick={handleExport}
              disabled={exporting}
              className="px-3 py-1.5 text-xs font-bold rounded-lg bg-brand-700 text-white hover:bg-lined disabled:opacity-60 transition-colors"
            >
              {exporting ? t("reports.exporting") : t("reports.exportCsv")}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-xs text-muted dark:text-mutedd border-b border-line dark:border-lined">
                <th className="py-2 text-start font-bold">{t("reports.bookingRef")}</th>
                <th className="py-2 text-start font-bold">{t("reports.customer")}</th>
                <th className="py-2 text-start font-bold">{t("reports.service")}</th>
                <th className="py-2 text-start font-bold">{t("reports.date")}</th>
                <th className="py-2 text-start font-bold">{t("reports.time")}</th>
                <th className="py-2 text-start font-bold">{t("reports.status")}</th>
                <th className="py-2 text-start font-bold">{t("reports.price")}</th>
              </tr>
            </thead>
            <tbody>
              {loadingBookings &&
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="py-2">
                      <div className="h-8 rounded bg-page dark:bg-softd animate-pulse" />
                    </td>
                  </tr>
                ))}
              {!loadingBookings && (bookings?.data.length ?? 0) === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-sm text-muted dark:text-mutedd"
                  >
                    {t("reports.noData")}
                  </td>
                </tr>
              )}
              {!loadingBookings &&
                bookings?.data.map((b) => (
                  <tr
                    key={b.id}
                    className="border-b border-page dark:border-softd last:border-0 hover:bg-soft/60 dark:hover:bg-softd/40 transition-colors"
                  >
                    <td className="py-2.5 font-mono text-xs text-muted dark:text-mutedd">
                      {b.booking_ref}
                    </td>
                    <td className="py-2.5 text-ink dark:text-inkinv font-semibold">
                      {b.user?.name ?? "—"}
                    </td>
                    <td className="py-2.5 text-muted dark:text-mutedd">
                      {b.therapy_session
                        ? isAr
                          ? b.therapy_session.name_ar
                          : b.therapy_session.name
                        : "—"}
                    </td>
                    <td className="py-2.5 text-muted dark:text-mutedd" dir="ltr">
                      {b.appointment_date}
                    </td>
                    <td className="py-2.5 text-muted dark:text-mutedd" dir="ltr">
                      {b.appointment_start} - {b.appointment_end}
                    </td>
                    <td className="py-2.5">
                      <span
                        className="text-[11px] font-bold px-2.5 py-1 rounded-full border"
                        style={{
                          color: STATUS_COLORS[b.status],
                          borderColor: `${STATUS_COLORS[b.status]}55`,
                          backgroundColor: `${STATUS_COLORS[b.status]}15`,
                        }}
                      >
                        {t(`reports.statuses.${b.status}` as const)}
                      </span>
                    </td>
                    <td className="py-2.5 text-muted dark:text-mutedd">
                      {b.therapy_session
                        ? `${moneyFmt.format(b.therapy_session.price)} ${t("common.currency")}`
                        : "—"}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {bookings && bookings.last_page > 1 && (
          <div className="mt-4 flex items-center justify-center gap-3 text-xs">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 rounded-lg border border-line dark:border-lined disabled:opacity-40 text-ink dark:text-inkinv"
            >
              {t("common.previous")}
            </button>
            <span className="text-muted dark:text-mutedd">
              {t("common.page")} {numberFmt.format(bookings.current_page)} {t("common.of")}{" "}
              {numberFmt.format(bookings.last_page)}
            </span>
            <button
              disabled={page >= bookings.last_page}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-line dark:border-lined disabled:opacity-40 text-ink dark:text-inkinv"
            >
              {t("common.next")}
            </button>
          </div>
        )}
      </Card>
    </motion.div>
  );
};

export default ReportsView;
