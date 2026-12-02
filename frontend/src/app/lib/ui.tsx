import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const I = ({ n, brand }: { n: string; brand?: boolean }) => <i className={`fa-${brand ? "brands" : "solid"} fa-${n}`} aria-hidden="true" />;
export const num = (n: number | string) => Number(n).toLocaleString("ar-EG");
export const money = (n: number) => `${num(n)} ج.م`;
/** Display any Latin digits as Arabic-Indic so digits look consistent across a screen. */
export const ar = (v: string | number | null | undefined) => String(v ?? "").replace(/[0-9]/g, (c) => "٠١٢٣٤٥٦٧٨٩"[Number(c)]);
export const CAT: Record<string, string> = { cupping: "الحجامة", massage: "المساج", recovery: "الريكافري", other: "جلسات خاصة" };
export const catName = (k: string | null) => (k && CAT[k]) || k || "خدمات";

/** Service names in the old data carry emoji; the design shows clean text. */
export const clean = (t: string | null | undefined) => (t || "").replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, "").trim();

/**
 * The one bottom-sheet pattern for the app: drag handle, swipe-down to dismiss
 * (from the grip, or anywhere when the content is scrolled to its top),
 * overlay tap and Escape to close, safe-area padding.
 */
export function BottomSheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let startY = 0, active = false, handle = false, moved = false;
    const ts = (e: TouchEvent) => {
      handle = !!(e.target as HTMLElement).closest(".sh-grip");
      active = handle || el.scrollTop <= 0;
      startY = e.touches[0].clientY;
      moved = false;
    };
    const tm = (e: TouchEvent) => {
      if (!active) return;
      const d = e.touches[0].clientY - startY;
      if (d <= 2) { el.style.transform = ""; return; }
      if (handle || el.scrollTop <= 0) {
        moved = true;
        el.style.transition = "none";
        el.style.transform = `translateY(${d}px)`;
        e.preventDefault();
      }
    };
    const te = (e: TouchEvent) => {
      if (!active) return;
      const m = moved, d = parseFloat((el.style.transform.match(/translateY\(([\d.]+)px\)/) || [])[1] || "0");
      el.style.transition = "";
      el.style.transform = "";
      active = false;
      if (m && d > 100) onClose();
      if (m) e.preventDefault();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", te);
    document.addEventListener("keydown", key);
    return () => { el.removeEventListener("touchstart", ts); el.removeEventListener("touchmove", tm); el.removeEventListener("touchend", te); document.removeEventListener("keydown", key); };
  }, [onClose]);
  return createPortal(
    <div className="ovl" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} ref={ref} onClick={(e) => e.stopPropagation()}>
        <div className="sh-grip" aria-hidden="true"><span /></div>
        {children}
      </div>
    </div>, document.body);
}
