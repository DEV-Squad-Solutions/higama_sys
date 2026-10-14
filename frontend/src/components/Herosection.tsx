import { Link } from "react-router-dom";
import heroBg from "../assets/hero-bg.webp";

const HeroSection = () => {
  return (
    <section className="relative flex min-h-screen items-center overflow-hidden">
      {/* الصورة كخلفية تغطي الشاشة كاملة (بدون تعتيم — الصورة تبان كاملة) */}
      <img
        src={heroBg}
        alt="ELSHARAWY RECOVERY — مركز الحجامة والاستشفاء المتكامل"
        className="absolute inset-0 h-full w-full select-none object-cover object-center"
      />

      {/* النص فوق الصورة — بألوان الصورة (أزرق غامق) + هالة بيضاء خفيفة للوضوح */}
      <div
        dir="rtl"
        className="relative z-10 w-full px-6 py-16 text-center md:container md:mx-auto md:px-6 md:text-right"
      >
        <div className="mx-auto max-w-xl md:mx-0">
          <h1 className="text-3xl font-black leading-[1.15] tracking-tight text-[#0E2A56] sm:text-4xl md:text-5xl">
            <span dir="ltr" className="inline-block font-black uppercase tracking-wider">
              <span className="text-[#184890] [text-shadow:0_2px_16px_rgba(255,255,255,0.95),0_1px_4px_rgba(255,255,255,0.9)]">ELSHARAWY</span>{" "}
              <span className="text-sky-400 [text-shadow:0_2px_16px_rgba(10,31,63,0.55),0_1px_4px_rgba(10,31,63,0.45)]">RECOVERY</span>
            </span>
            <span className="mt-3 block text-lg font-bold text-[#0E2A56] [text-shadow:0_1px_14px_rgba(255,255,255,0.95)] sm:text-xl md:text-2xl">
              مركز الحجامة والاستشفاء المتكامل
            </span>
          </h1>

          <p className="mt-3 text-sm font-medium leading-relaxed text-[#0E2A56]/85 [text-shadow:0_1px_12px_rgba(255,255,255,0.9)] md:text-base">
            جلسات حجامة احترافية بأيدي خبراء معتمدين — احجز جلستك في دقيقة واحدة.
          </p>

          <div className="mt-6 flex justify-center md:justify-start">
            <Link
              to="/booking"
              className="btn-shine w-full rounded-2xl bg-[#184890] px-8 py-4 text-center font-extrabold text-white shadow-xl shadow-[#0A1F3F]/30 transition hover:-translate-y-0.5 hover:bg-[#143C75] sm:w-auto"
            >
              احجز جلستك الآن
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
