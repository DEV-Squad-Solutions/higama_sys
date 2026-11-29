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