import { useEffect, useMemo, useRef, type ReactNode, useState } from "react";
import { createPortal } from "react-dom";

export const I = ({ n, brand }: { n: string; brand?: boolean }) => <i className={`fa-${brand ? "brands" : "solid"} fa-${n}`} aria-hidden="true" />;
export const num = (n: number | string) => Number(n).toLocaleString("ar-EG");
/** Arabic month and weekday names, Latin digits: the admin reads dates without Arabic-Indic numerals. */
export const AR_LOCALE = "ar-EG-u-nu-latn";
/** Latin digits for counts and stat values, so a figure never reads as a glyph (٠ looks like a dot at 24px). */
export const numL = (n: number | string) => Number(n).toLocaleString("en-US");
/** "2026-12" or "2026-12-04" → «ديسمبر ٢٠٢٦» — the admin never shows a raw year-month. */
export const ymLabel = (v: string) => {
  const m = /^(\d{4})-(\d{2})/.exec(v);
  if (!m) return v;
  return new Date(Number(m[1]), Number(m[2]) - 1, 1, 12).toLocaleDateString(AR_LOCALE, { month: "long", year: "numeric" });
};
export const money = (n: number) => `${num(n)} ج.م`;
export const moneyL = (n: number) => `${numL(n)} ج.م`;
/** Admin date: «السبت 5 ديسمبر 2026» — Arabic names, Latin digits. */
export const dateL = (v: string | number | Date, opts: Intl.DateTimeFormatOptions) => new Date(v).toLocaleString(AR_LOCALE, opts);
export const fmtDateL = (d: string) => new Date(d + "T00:00:00").toLocaleDateString(AR_LOCALE, { weekday: "long", day: "numeric", month: "long" });
export const fmtTimeL = (t: string) => { const [h, m] = t.split(":").map(Number); return `${numL(h % 12 || 12)}:${String(m).padStart(2, "0")} ${h < 12 ? "ص" : "م"}`; };
/** Arabic plural agreement for a counted noun: 1 نتيجة، 2 نتيجتان، 3–10 نتائج، 11+ نتيجة. */
export const arCount = (n: number, f: { one: string; two: string; few: string; many: string }) => {
  const v = Math.abs(Math.trunc(Number(n) || 0));
  const t = v % 100, w = v % 10;
  const word = t === 1 ? f.one : t === 2 ? f.two : w >= 3 && w <= 10 ? f.few : f.many;
  return `${numL(v)} ${word}`;
};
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
  const [closing, setClosing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const close = () => {
    if (closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { onClose(); return; }
    setClosing(true);
    timer.current = setTimeout(onClose, 260);
  };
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
      active = false;
      if (m && d > 100) {
        // fly out from the finger position, scrim fades via the closing class
        el.style.transition = "transform .26s cubic-bezier(.3,.7,.4,1)";
        el.style.transform = "translateY(105%)";
        close();
      } else {
        // spring back to place
        el.style.transition = "";
        el.style.transform = "";
      }
      if (m) e.preventDefault();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", te);
    document.addEventListener("keydown", key);
    return () => { el.removeEventListener("touchstart", ts); el.removeEventListener("touchmove", tm); el.removeEventListener("touchend", te); document.removeEventListener("keydown", key); };
  }, [onClose, closing]);
  return createPortal(
    <div className={closing ? "ovl sh-closing" : "ovl"} onClick={close}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} ref={ref} onClick={(e) => e.stopPropagation()}>
        <div className="sh-grip" aria-hidden="true"><span /></div>
        {children}
      </div>
    </div>, document.body);
}

/** Styled Arabic image picker: a button that opens the file dialog, then a thumbnail preview with the file name and a remove button. */
export function FilePick({ file, set, label = "اختيار صورة", video = false }: { file: File | null; set: (f: File | null) => void; label?: string; video?: boolean }) {
  const inp = useRef<HTMLInputElement>(null);
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <div className="fpick">
      <input ref={inp} type="file" accept={video ? "image/*,video/*" : "image/*"} hidden onChange={(e) => { set(e.target.files?.[0] || null); e.target.value = ""; }} />
      {file && url ? (
        <div className="fpick-on">
          {file.type.startsWith("video/") ? <video src={url} muted preload="metadata" /> : <img src={url} alt="" />}
          <span className="fpick-name" dir="ltr">{file.name}</span>
          <button type="button" className="btn sm ghost ic" aria-label="إزالة الصورة" onClick={() => set(null)}><I n="xmark" /></button>
        </div>
      ) : (
        <button type="button" className="btn sec fpick-btn" onClick={() => inp.current?.click()}><I n="image" />{label}</button>
      )}
    </div>
  );
}
