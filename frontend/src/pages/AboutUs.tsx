import Icon from "../components/ui/Icon";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

export default function AboutUs() {
  const navigate = useNavigate();

  return (
    <div className="er-page p-6" dir="rtl">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="er-card p-8 rounded-3xl shadow-xl relative overflow-hidden text-justify max-w-3xl mx-auto"
      >
        <span className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l from-brand-700 to-brand-500" />
        <h1 className="text-3xl font-bold text-ink dark:text-inkinv">
          مرحبًا بكم في{" "}
          <span dir="ltr">
            <span className="text-brand-700 dark:text-brand-300">ELSHARAWY</span>{" "}
            <span className="text-sky-500 dark:text-sky-400">RECOVERY</span>
          </span>
        </h1>

        <p className="text-muted dark:text-mutedd mt-2 leading-relaxed">
          مركز متخصص في الحجامة العلاجية، المساج العلاجي والاسترخائي، الريكافري
          الرياضي، والتأهيل الحركي.
        </p>

        {/* Back Button */}
        <button
          onClick={() => navigate(-1)}
          className="absolute top-4 left-4 bg-brand-700 text-white px-4 py-2 rounded-full text-sm font-bold shadow hover:scale-105 transition"
        >
          <Icon name="back" /> رجوع
        </button>
      </motion.div>

      {/* Content */}
      <div className="mt-8 space-y-6 text-justify max-w-3xl mx-auto">
        <Card title="من نحن">
          نحن مركز متخصص في تقديم خدمات علاجية متكاملة تعتمد على الدمج بين
          الأساليب العلمية الحديثة والخبرة العملية في التعامل مع مختلف الحالات،
          بدايةً من آلام العضلات والمفاصل وحتى إصابات الملاعب وبرامج التأهيل
          والاستشفاء الرياضي.
        </Card>

        <Card title="رسالتنا">
          تقديم خدمات علاجية احترافية تساعد على تحسين الصحة، تخفيف الألم،
          واستعادة النشاط والحيوية من خلال تقييم دقيق وخطط علاجية مخصصة لكل
          حالة، بدون مبالغة أو وعود غير واقعية.
        </Card>

        <Card title="هدفنا">
          توفير تجربة علاجية متكاملة تعتمد على المتابعة المستمرة والاهتمام
          بالتفاصيل، لتحقيق أفضل نتائج ممكنة لكل عميل وفق احتياجاته الفردية.
        </Card>

        <Card title="قيمنا">
          <ul className="space-y-2 list-disc pr-5 marker:text-brand-700 dark:marker:text-brand-300">
            <li>الشفافية والوضوح بدون تجميل</li>
            <li>النظافة والمعايير المهنية العالية</li>
            <li>احترام احتياجات كل عميل</li>
            <li>الدمج بين التراث والعلم الحديث</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

/* ---------- CARD ---------- */

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      whileHover={{ scale: 1.02 }}
      transition={{ duration: 0.4 }}
      className="er-card rounded-2xl shadow-md p-6 border-r-4 border-r-brand-700 dark:border-r-brand-500"
    >
      <h2 className="text-xl font-bold text-ink dark:text-inkinv mb-3">
        {title}
      </h2>
      <div className="text-muted dark:text-mutedd leading-relaxed">
        {children}
      </div>
    </motion.div>
  );
}
