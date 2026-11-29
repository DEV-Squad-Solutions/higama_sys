import { Link } from "react-router-dom";
import {
  FaFacebookF,
  FaTiktok,
  FaWhatsapp,
} from "react-icons/fa";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { sessionService } from "../../services/api";

export default function Footer() {
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { t, i18n } = useTranslation();
  const isAr = i18n.language.startsWith("ar");

  useEffect(() => {
    const fetchServices = async () => {
      try {
        const response = await sessionService.getAll();
        setServices(response?.data || []);
      } catch (error) {
        console.error("Failed to load services:", error);
        setServices([]);
      } finally {
        setLoading(false);
      }
    };

    fetchServices();
  }, []);

  return (
    <footer
      className="bg-[#E7EEF7] dark:bg-[#0A1F3F] border-t border-[#DEE9F5] dark:border-[#143C75] transition-colors duration-300"
    >
      <div className="container mx-auto px-6 py-12">
        {/* GRID */}
        <div className="grid md:grid-cols-4 gap-10 text-start">
          {/* BRAND */}
          <div>
            <h2 className="text-2xl font-extrabold text-[#0E2A56] dark:text-[#E8F0FB]">
              <span dir="ltr" className="inline-block">
                <span>
                  <span className="text-[#184890] dark:text-[#6E9CD2]">ELSHARAWY</span>{" "}
                  <span className="text-sky-500 dark:text-sky-400">RECOVERY</span>
                </span>
              </span>
            </h2>

            <p className="mt-3 text-sm text-[#5A6A85] dark:text-[#9DB6D6] leading-relaxed">
              {t("footer.about")}
            </p>
          </div>

          {/* SERVICES */}
          <div>
            <h3 className="font-bold text-[#0E2A56] dark:text-[#E8F0FB] mb-3">
              {t("footer.services")}
            </h3>

            <ul className="space-y-2 text-sm text-[#5A6A85] dark:text-[#9DB6D6]">
              {loading ? (
                <li className="opacity-50">{t("common.loading")}</li>
              ) : services.length > 0 ? (
                services.map((service) => (
                  <li key={service.id}>
                    <Link
                      to="/booking"
                      className="hover:text-[#184890] dark:hover:text-[#6E9CD2] transition"
                    >
                      {isAr ? service?.name_ar : service?.name ?? service?.name_ar}
                    </Link>
                  </li>
                ))
              ) : (
                <li className="opacity-50">{t("footer.noServices")}</li>
              )}
            </ul>
          </div>

          {/* LINKS */}
          <div>
            <h3 className="font-bold text-[#0E2A56] dark:text-[#E8F0FB] mb-3">
              {t("footer.links")}
            </h3>

            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  to="/about_us"
                  className="text-[#5A6A85] dark:text-[#9DB6D6] hover:text-[#184890] dark:hover:text-[#6E9CD2] transition"
                >
                  {t("footer.aboutUs")}
                </Link>
              </li>
              <li>
                <Link
                  to="/hijama_guide"
                  className="text-[#5A6A85] dark:text-[#9DB6D6] hover:text-[#184890] dark:hover:text-[#6E9CD2] transition"
                >
                  {t("footer.hijamaGuide")}
                </Link>
              </li>
            </ul>
          </div>

          {/* CONTACT */}
          <div>
            <h3 className="font-bold text-[#0E2A56] dark:text-[#E8F0FB] mb-3">
              {t("footer.contact")}
            </h3>

            <ul className="space-y-2 text-sm text-[#5A6A85] dark:text-[#9DB6D6]">
              <li>
                📞
                <a
                  href="tel:+201031830595"
                  className="hover:text-[#184890] dark:hover:text-[#6E9CD2] transition"
                  dir="ltr"
                >
                  01031830595
                </a>
              </li>

              <li>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://maps.app.goo.gl/AkL9yxzJNQ4DTodT6"
                  className="hover:text-[#184890] dark:hover:text-[#6E9CD2] transition"
                >
                  🗺️ {t("footer.locationMap")}
                </a>
              </li>
            </ul>

            {/* SOCIAL */}
            <div className="flex justify-start gap-4 mt-5 text-xl text-[#5A6A85] dark:text-[#9DB6D6]">
              <a
                href="https://wa.me/201031830595"
                className="hover:text-green-500 hover:scale-110 transition"
              >
                <FaWhatsapp />
              </a>

              <a
                href="https://www.facebook.com/share/1EDRsWSDnp/"
                className="hover:text-[#184890] dark:hover:text-[#6E9CD2] hover:scale-110 transition"
              >
                <FaFacebookF />
              </a>

              <a
                href="https://www.tiktok.com/@pro.recovery1"
                className="hover:text-black dark:hover:text-white hover:scale-110 transition"
              >
                <FaTiktok />
              </a>
            </div>
          </div>
        </div>

        {/* COPYRIGHT */}
        <div className="flex items-center justify-center mt-10 pt-6 border-t border-[#DEE9F5] dark:border-[#143C75] text-sm text-[#5A6A85] dark:text-[#7A93B8] gap-2">
          <a
            href="https://dev-squad-orpin.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              src="./logo.png"
              alt="ELSHARAWY RECOVERY"
              loading="lazy"
              decoding="async"
              className="w-6 h-6 rounded-full animate-spin hover:animate-none transition"
            />
          </a>

          <span>{t("footer.rights")} © 2026</span>
        </div>
      </div>
    </footer>
  );
}
