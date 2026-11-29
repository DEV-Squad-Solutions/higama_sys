import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { TherapySession } from "../types";
import { sessionService } from "../services/api";

const normalizeServices = (response: any): TherapySession[] => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.services)) return response.data.services;
  if (Array.isArray(response?.services)) return response.services;
  return [];
};

const SkeletonCard = () => (
  <div className="h-44 rounded-2xl er-skel" />
);

const ServicesSection = () => {
  const [services, setServices] = useState<TherapySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { t, i18n } = useTranslation();
  const isAr = i18n.language.startsWith("ar");

  useEffect(() => {
    const controller = new AbortController();

    const loadServices = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await sessionService.getAll({
          signal: controller.signal,
        });

        const data = normalizeServices(response);

        setServices(data);
      } catch (err: any) {
        if (err.name === "AbortError") return;

        console.error("Failed to load services:", err);
        setServices([]);
        setError(t("services.loadError"));
      } finally {
        setLoading(false);
      }
    };

    loadServices();

    return () => controller.abort();
  }, []);

  const hasServices = services.length > 0;

  return (
    <section id="services" className="py-14 bg-white dark:bg-[#0A1F3F] transition-colors duration-300">
      <div className="container mx-auto px-6">

        {/* Header */}
        <div className="text-center mb-8">
          <h2 className="text-3xl font-extrabold text-[#0E2A56] dark:text-[#E8F0FB]">
            {t("services.title")}
          </h2>
          <div className="mt-3 flex justify-center">
            <span className="h-1 w-20 rounded-full bg-gradient-to-l from-[#184890] to-[#3A77B5]" />
          </div>
          <p className="mt-2 text-[#5A6A85] dark:text-[#9DB6D6]">
            {t("services.subtitle")}
          </p>
        </div>

        {/* Loading */}
        {loading && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="max-w-lg mx-auto rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-6 text-center">
            <div className="text-4xl mb-3">⚠️</div>
            <h3 className="font-bold text-red-700 dark:text-red-300">{t("services.errorTitle")}</h3>
            <p className="text-red-600 dark:text-red-400 mt-2">{error}</p>

            <button
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-white hover:bg-red-700 transition"
            >
              {t("services.retry")}
            </button>
          </div>
        )}

        {/* Empty */}
        {!loading && !error && !hasServices && (
          <div className="py-20 text-center">
            <div className="text-6xl mb-4">📭</div>
            <h3 className="text-xl font-bold text-[#0E2A56] dark:text-[#E8F0FB]">
              {t("services.emptyTitle")}
            </h3>
            <p className="mt-2 text-[#5A6A85] dark:text-[#9DB6D6]">
              {t("services.emptyHint")}
            </p>
          </div>
        )}

        {/* Grid */}
        {!loading && !error && hasServices && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => (
              <motion.div
                key={service.id ?? `${service.name_ar}-${index}`}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.25, delay: index * 0.03 }}
                className="group rounded-2xl er-card p-6 transition hover:shadow-xl hover:border-[#3A77B5]/40"
              >
                {/* Icon */}
                <div className="mb-3">
                  {service.icon_url ? (
                    <img
                      src={service.icon_url}
                      alt={service.name_ar}
                      loading="lazy"
                      className="w-16 h-16 rounded-xl object-cover group-hover:scale-105 transition"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-[#E6EDF7] dark:bg-[#13305A]" />
                  )}
                </div>

                {/* Title */}
                <h3 className="text-xl font-bold text-[#0E2A56] dark:text-[#E8F0FB]">
                  {(isAr ? service.name_ar : service.name ?? service.name_ar) ||
                    t("services.fallbackName")}
                </h3>

                {/* Desc */}
                <p className="mt-2 text-sm text-[#5A6A85] dark:text-[#9DB6D6] line-clamp-3">
                  {service.description ||
                    t("services.fallbackDesc")}
                </p>

                {/* Meta */}
                <div className="mt-4 flex justify-between text-sm">
                  <span className="font-bold text-[#184890] dark:text-[#6E9CD2]">
                    {service.price ?? 0} {t("common.currency")}
                  </span>
                  <span className="text-[#5A6A85] dark:text-[#9DB6D6]">
                    ⏱ {service.duration_minutes ?? 0} {t("services.minutes")}
                  </span>
                </div>

                {/* CTA — يفتح الحجز مع تحديد هذه الخدمة تلقائياً */}
                <Link
                  to={`/booking?session=${service.id}`}
                  className="er-btn mt-4 block rounded-xl py-2 text-center"
                >
                  {t("services.bookNow")}
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default ServicesSection;
