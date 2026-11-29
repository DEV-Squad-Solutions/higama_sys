/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // ─── هوية ELSHARAWY RECOVERY — أزرق ملكي من الصورة المعتمدة ───
        brand: {
          50: "#EFF5FB",
          100: "#DEE9F5",
          200: "#C0D2EA",
          300: "#A0BCE0",
          400: "#6E9CD2",
          500: "#3A77B5",
          600: "#184890", // الأزرق الملكي الأساسي
          700: "#143C75",
          800: "#0F2E5C",
          900: "#0A1F3F",
          950: "#061327",
        },
        // كل أكسنت emerald في الموقع -> أزرق الهوية
        emerald: {
          50: "#EFF5FB",
          100: "#DEE9F5",
          200: "#C0D2EA",
          300: "#A0BCE0",
          400: "#6E9CD2",
          500: "#3A77B5",
          600: "#184890",
          700: "#143C75",
          800: "#0F2E5C",
          900: "#0A1F3F",
          950: "#061327",
        },
        // كل أزرق Tailwind -> درجات الهوية (توحيد الموقع)
        blue: {
          50: "#EFF5FB",
          100: "#DEE9F5",
          200: "#C0D2EA",
          300: "#A0BCE0",
          400: "#6E9CD2",
          500: "#3A77B5",
          600: "#184890",
          700: "#143C75",
          800: "#0F2E5C",
          900: "#0A1F3F",
          950: "#061327",
        },
        ink: "#0E2A56",        // نص كحلي أساسي
        page: "#EFF4FA",       // خلفية الموقع الفاتحة
      },
      colors: {
        // Design tokens — driven by CSS variables so accent themes can restyle everything
        brand: {
          200: "rgb(var(--c-brand-200) / <alpha-value>)",
          300: "rgb(var(--c-brand-300) / <alpha-value>)",
          500: "rgb(var(--c-brand-500) / <alpha-value>)",
          700: "rgb(var(--c-brand-700) / <alpha-value>)",
        },
        ink:    "rgb(var(--c-ink) / <alpha-value>)",
        inkinv: "rgb(var(--c-ink-inv) / <alpha-value>)",
        muted:  "rgb(var(--c-muted) / <alpha-value>)",
        mutedd: "rgb(var(--c-muted-d) / <alpha-value>)",
        faint:  "rgb(var(--c-faint) / <alpha-value>)",
        faintd: "rgb(var(--c-faint-d) / <alpha-value>)",
        page:   "rgb(var(--c-page) / <alpha-value>)",
        paged:  "rgb(var(--c-page-d) / <alpha-value>)",
        cardd:  "rgb(var(--c-card-d) / <alpha-value>)",
        soft:   "rgb(var(--c-soft) / <alpha-value>)",
        softd:  "rgb(var(--c-soft-d) / <alpha-value>)",
        line:   "rgb(var(--c-line) / <alpha-value>)",
        lined:  "rgb(var(--c-line-d) / <alpha-value>)",
        linestrong:  "rgb(var(--c-line-strong) / <alpha-value>)",
        linestrongd: "rgb(var(--c-line-strong-d) / <alpha-value>)",
        track:  "rgb(var(--c-track) / <alpha-value>)",
        trackd: "rgb(var(--c-track-d) / <alpha-value>)",
        ghost:  "rgb(var(--c-ghost) / <alpha-value>)",
        ghostd: "rgb(var(--c-ghost-d) / <alpha-value>)",
      },
      fontFamily: {
        sans: [
          "Tajawal",
          "Cairo",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        display: [
          "Cairo",
          "Tajawal",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 8px 30px rgba(15, 46, 92, 0.10)",
        soft: "0 4px 20px rgba(15, 46, 92, 0.08)",
      },
    },
  },
  plugins: [],
};