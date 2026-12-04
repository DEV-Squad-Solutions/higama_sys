/* Motion respects the user's system setting.
   CSS transitions and animations are already neutralised globally under
   prefers-reduced-motion; these helpers cover the JS-driven scrolling that CSS
   cannot reach. */
export const reducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

export const scrollBehavior = (): ScrollBehavior => (reducedMotion() ? "auto" : "smooth");
