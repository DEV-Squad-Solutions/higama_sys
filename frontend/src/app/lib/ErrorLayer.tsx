import { useEffect, useState } from "react";
import { I } from "./ui";
import { scrollBehavior } from "./motion";

const ICON = '<i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>';

/** Find the input a server error key belongs to: name="key", id="key" or id="<form>-key". */
const findField = (key: string): HTMLElement | null => {
  const k = key.split(".")[0];
  const esc = (window.CSS && CSS.escape) ? CSS.escape(k) : k;
  return document.querySelector<HTMLElement>(`[name="${esc}"], #${esc}, [id$="-${esc}"]`);
};

const clearInline = () => document.querySelectorAll(".inline-err").forEach((n) => { n.closest(".fld, .hr")?.classList.remove("bad"); n.remove(); });

/** Elegant server validation: a small Arabic message under each field plus one banner that lists them. */
export default function ErrorLayer() {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    let t: number | undefined;
    const on = (ev: Event) => {
      const errors = (ev as CustomEvent<Record<string, string[]>>).detail || {};
      clearInline();
      const all: string[] = []; let first: HTMLElement | null = null;
      for (const [k, msgs] of Object.entries(errors)) {
        const m = msgs?.[0]; if (!m) continue;
        all.push(m);
        const el = findField(k); const box = el?.closest(".fld, .hr") as HTMLElement | null;
        if (el && box) {
          box.classList.add("bad");
          const d = document.createElement("div"); d.className = "inline-err"; d.setAttribute("role", "alert"); d.innerHTML = ICON; d.append(document.createTextNode(" " + m));
          box.appendChild(d);
          const off = () => { box.classList.remove("bad"); d.remove(); el.removeEventListener("input", off); };
          el.addEventListener("input", off);
          first = first || el;
        }
      }
      setList(all.slice(0, 4)); window.clearTimeout(t); t = window.setTimeout(() => setList([]), 7000);
      if (first) { first.scrollIntoView({ block: "center", behavior: scrollBehavior() }); try { first.focus({ preventScroll: true }); } catch { /* ignore */ } }
    };
    window.addEventListener("er:errors", on);
    return () => { window.removeEventListener("er:errors", on); window.clearTimeout(t); };
  }, []);
  if (!list.length) return null;
  return (
    <div className="errbar" role="alert" aria-live="assertive">
      <div className="errbar-in"><span className="errbar-ic"><I n="triangle-exclamation" /></span>
        <div className="errbar-tx"><b>راجع البيانات اللي كتبتها</b><ul>{list.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
        <button className="errbar-x" onClick={() => setList([])} aria-label="إغلاق"><I n="xmark" /></button></div>
    </div>
  );
}
