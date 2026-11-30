import Icon from "../components/ui/Icon";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

export default function HijamaGuide() {
  const navigate = useNavigate();

  return (
    <div className="er-page p-6" dir="rtl">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -50, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="text-center er-card p-8 rounded-3xl shadow-xl relative overflow-hidden"
      >
        <span className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l from-brand-700 to-brand-500" />
        <h1 className="text-3xl font-black text-ink dark:text-inkinv">دليل الحجامة</h1>
        <p className="mt-2 text-muted dark:text-mutedd">
          قبل - أثناء - بعد الحجامة
        </p>

        {/* Back Button */}
        <button
          onClick={() => navigate(-1)}
          className="absolute top-4 left-4 bg-brand-700 text-white px-4 py-2 rounded-full text-sm font-bold shadow-lg hover:bg-lined hover:scale-105 transition-all"
        >
          <Icon name="back" /> رجوع
        </button>
      </motion.div>

      {/* Content */}
      <div className="space-y-6 mt-8 max-w-3xl mx-auto">

        <Card title="ما هي الحجامة">
          الحجامة تقنية علاجية قديمة تعتمد على تحسين الدورة الدموية عبر سحب دم
          بكميات بسيطة لتنشيط الجسم.
        </Card>

        <Card title="كيفية عمل الحجامة">
          <List items={[
            "تعقيم شامل للأدوات",
            "وضع الكؤوس لخلق شفط قوي",
            "خدوش سطحية دقيقة",
            "سحب الدم بكميات صغيرة",
            "تنظيف وتعقيم بعد الانتهاء"
          ]} />

          <Warning text="لا تُجرى إلا على يد مختص محترف." />
        </Card>

        <Card title="قبل الحجامة">
          <List items={[
            "تجنب الأكل الثقيل",
            "شرب الماء بكثرة",
            "تجنب مميعات الدم",
            "الراحة النفسية"
          ]} />
        </Card>

        <Card title="بعد الحجامة">
          <List items={[
            "راحة 24 ساعة",
            "تجنب الرياضة",
            "شرب سوائل كثيرة",
            "تجنب الماء الساخن"
          ]} />

          <Warning text="احمرار خفيف طبيعي ويختفي خلال أيام." />
        </Card>

      </div>
    </div>
  );
}

/* ---------- CARD ---------- */

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      whileHover={{ scale: 1.02 }}
      transition={{ duration: 0.4 }}
      className="er-card rounded-2xl shadow-lg p-6 border-r-4 border-r-brand-700"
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

/* ---------- LIST ---------- */

function List({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 pr-5 list-disc marker:text-brand-700 dark:marker:text-brand-300">
      {items.map((item, i) => (
        <motion.li
          key={i}
          initial={{ opacity: 0, x: 20 }}
          whileInView={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.05 }}
        >
          {item}
        </motion.li>
      ))}
    </ul>
  );
}

/* ---------- WARNING ---------- */

function Warning({ text }: { text: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      whileInView={{ opacity: 1, scale: 1 }}
      className="mt-4 bg-amber-100 dark:bg-amber-500/10 border-r-4 border-amber-500 p-3 rounded-lg text-sm text-amber-900 dark:text-amber-200 shadow-sm"
    >
      <Icon name="warning" /> {text}
    </motion.div>
  );
}
