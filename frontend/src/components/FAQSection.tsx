import   { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "react-i18next";

interface FaqItem {
  q: string;
  a: string;
}

const FAQSection = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const { t } = useTranslation();
  const faqs = t("faq.items", { returnObjects: true }) as FaqItem[];

  const toggle = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section className="py-20 bg-white dark:bg-gray-900 transition-colors duration-500">

      <div className="container mx-auto px-6 max-w-3xl">

        {/* HEADER */}
        <div className="text-center mb-12">

          <h2 className="text-3xl md:text-4xl font-extrabold text-ink dark:text-white">
            {t("faq.title")}
          </h2>

          <div className="mt-3 flex justify-center">
            <span className="h-1 w-20 rounded-full bg-gradient-to-l from-brand-700 to-brand-500" />
          </div>

          <p className="mt-3 text-gray-600 dark:text-gray-400">
            {t("faq.subtitle")}
          </p>

        </div>

        {/* FAQ LIST */}
        <div className="space-y-3">

          {faqs.map((item, i) => {
            const isOpen = openIndex === i;

            return (
              <div
                key={i}
                className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden"
              >

                {/* QUESTION */}
                <button
                  onClick={() => toggle(i)}
                  className="w-full text-start px-5 py-4 flex justify-between items-center bg-gray-50 dark:bg-gray-950 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                >
                  <span className="font-medium text-ink dark:text-white">
                    {item.q}
                  </span>

                  <span className="text-xl text-blue-600">
                    {isOpen ? "−" : "+"}
                  </span>
                </button>

                {/* ANSWER */}
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="px-5 py-4 text-sm text-gray-600 dark:text-gray-300 leading-[1.6] bg-white dark:bg-gray-900"
                    >
                      {item.a}
                    </motion.div>
                  )}
                </AnimatePresence>

              </div>
            );
          })}

        </div>

      </div>

    </section>
  );
};

export default FAQSection;