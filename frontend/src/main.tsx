import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./app/styles/tokens.css";
import "./app/styles/app.css";
import "./app/styles/bars.css";
import "./app/styles/motion.css";
import Root from "./app/Root";

createRoot(document.getElementById("root")!).render(<StrictMode><Root /></StrictMode>);
