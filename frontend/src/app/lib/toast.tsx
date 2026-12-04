import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { I } from "./ui";

type Kind = "ok" | "err";
type Item = { id: number; kind: Kind; text: string };
type Push = (kind: Kind, text: string) => void;

const Ctx = createContext<Push>(() => {});
export const useToast = () => useContext(Ctx);

/* One toast surface for the whole app. Success messages are polite, failures are
   assertive, and both live in the same region so screen readers hear one voice. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const seq = useRef(0);
  const timers = useRef<number[]>([]);
  const push = useCallback<Push>((kind, text) => {
    const id = ++seq.current;
    setItems((l) => [...l.slice(-2), { id, kind, text }]);
    timers.current.push(window.setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), kind === "err" ? 6000 : 4000));
  }, []);
  useEffect(() => () => { timers.current.forEach(clearTimeout); timers.current = []; }, []);
  const value = useMemo(() => push, [push]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`} role={t.kind === "err" ? "alert" : "status"}>
            <I n={t.kind === "err" ? "circle-exclamation" : "circle-check"} />
            <span>{t.text}</span>
            <button type="button" className="toast-x" aria-label="إغلاق" onClick={() => setItems((l) => l.filter((x) => x.id !== t.id))}>
              <I n="xmark" />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
