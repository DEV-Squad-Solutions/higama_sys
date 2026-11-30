import Icon from "./ui/Icon";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

const CTASection = () => {
  const { t } = useTranslation();

  return (
    <section className="relative py-16 overflow-hidden bg-gradient-to-b from-lined via-brand-700 to-brand-500">
      {/* توهج خفيف */}
      <div className="absolute inset-0 bg-cardd/20" />

      <div className="container mx-auto px-6 relative z-10 text-center max-w-2xl">

        {/* TITLE */}
        <h2 className="text-3xl md:text-5xl font-extrabold text-white leading-[1.2]">
          {t("home.ctaTitleTop")}
          <br />
          <span className="text-brand-200">{t("home.ctaTitleAccent")}</span>
        </h2>

        {/* DESCRIPTION */}
        <p className="mt-4 text-white/85 leading-[1.6]">
          {t("home.ctaDesc")}
        </p>

        {/* BUTTONS */}
        <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">

          {/* PRIMARY CTA */}
          <Link
            to="/booking"
            className="btn-shine px-8 py-4 rounded-xl bg-white text-brand-700 hover:bg-line transition font-extrabold shadow-lg shadow-cardd/30"
          >
            {t("home.ctaBook")}
          </Link>

          {/* SECONDARY CTA */}
          <a
            href="tel:+201031830595"
            className="px-8 py-4 rounded-xl border border-white/40 text-white hover:bg-white/10 hover:border-white/70 transition font-medium"
          >
            <Icon name="phone" /> {t("home.ctaCall")}
          </a>

        </div>

      </div>

    </section>
  );
};

export default CTASection;