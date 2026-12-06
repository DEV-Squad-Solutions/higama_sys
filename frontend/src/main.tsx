import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/tajawal/arabic-400.css";
import "@fontsource/tajawal/latin-400.css";
import "@fontsource/tajawal/arabic-500.css";
import "@fontsource/tajawal/latin-500.css";
import "@fontsource/tajawal/arabic-700.css";
import "@fontsource/tajawal/latin-700.css";
import "@fontsource/tajawal/arabic-800.css";
import "@fontsource/tajawal/latin-800.css";
import "@fontsource/tajawal/arabic-900.css";
import "@fontsource/tajawal/latin-900.css";
import "@fontsource/cairo/arabic-600.css";
import "@fontsource/cairo/latin-600.css";
import "@fontsource/cairo/arabic-700.css";
import "@fontsource/cairo/latin-700.css";
import "@fontsource/cairo/arabic-800.css";
import "@fontsource/cairo/latin-800.css";
import "@fontsource/cairo/arabic-900.css";
import "@fontsource/cairo/latin-900.css";
import "./app/styles/tokens.css";
import "./app/styles/app.css";
import "./app/styles/bars.css";
import "./app/styles/motion.css";
import "./app/styles/elsharawy.css";
import Root from "./app/Root";

createRoot(document.getElementById("root")!).render(<StrictMode><Root /></StrictMode>);

// calm placeholder for images that fail to load
document.addEventListener("error", (e) => {
  const t = e.target;
  if (t instanceof HTMLImageElement && !t.classList.contains("img-fallback")) t.classList.add("img-fallback");
}, true);
