import { lazy, Suspense } from "react";
import Layout from "../components/ui/layout";
import HeroSection from "../components/Herosection";

// ── الأقسام تحت الطي تُحمَّل عند الطلب (lazy) لسرعة أول ظهور ──
const ServicesSection = lazy(() => import("../components/ServicesSection"));
const CTASection = lazy(() => import("../components/CTASection"));
const ConsultationSection = lazy(() => import("../components/ConsultationSection"));

// placeholder خفيف أثناء تحميل أي قسم
function SectionFallback() {
  return <div className="min-h-[40vh] bg-[#EFF4FA] dark:bg-[#061327]" aria-hidden="true" />;
}

function Home() {
  return (
    <Layout>
      <HeroSection />
      <Suspense fallback={<SectionFallback />}>
        <ServicesSection />
      </Suspense>
      <Suspense fallback={<SectionFallback />}>
        <CTASection />
      </Suspense>
      <Suspense fallback={<SectionFallback />}>
        <ConsultationSection />
      </Suspense>
    </Layout>
  );
}

export default Home;
