import Icon from "../ui/Icon";
import { useEffect, useRef, useState } from "react";
import type { BookingStatus } from "../../types";
import { STATUS_CFG } from "./adminTypes";

// ─── Tiny UI helpers ──────────────────────────────────────────
export const Skeleton = ({ cls = "" }: { cls?: string }) => (
  <div className={`rounded-2xl bg-page animate-pulse ${cls}`} />
);

export const Badge = ({ status }: { status: BookingStatus }) => (
  <span
    className={`text-[11px] font-bold px-2.5 py-1 rounded-full border whitespace-nowrap ${STATUS_CFG[status].tw}`}
  >
    {STATUS_CFG[status].label}
  </span>
);

// ─── Animated counter hook ────────────────────────────────────
export function useCounter(target: number, duration = 1200) {
  const [val, setVal] = useState(0);
  const raf = useRef<number>(0);
  useEffect(() => {
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(ease * target));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration]);
  return val;
}

// ─── Toast ────────────────────────────────────────────────────
export function Toast({ msg, type }: { msg: string; type: "ok" | "err" }) {
  return (
    <div
      className={`
      fixed top-4 left-1/2 -translate-x-1/2 z-[999] px-5 py-3 rounded-2xl
      text-sm font-semibold border shadow-2xl backdrop-blur-sm
      animate-[fadeDown_.3s_ease]
      ${
        type === "ok"
          ? "bg-emerald-900/80 border-emerald-500/50 text-emerald-300"
          : "bg-red-900/80    border-red-500/50    text-red-300"
      }
    `}
    >
      {type === "ok" ? <><Icon name="confirmed" /> </> : <><Icon name="warning" /> </>}
      {msg}
    </div>
  );
}

// ─── Confirm Dialog ───────────────────────────────────────────
export interface ConfirmProps {
  title: string;
  body: string;
  onConfirm: () => void;
  onCancel: () => void;
}
export function ConfirmDialog({ title, body, onConfirm, onCancel }: ConfirmProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-white border border-linestrong rounded-3xl p-6 shadow-2xl animate-[fadeDown_.25s_ease]">
        <div className="text-center mb-5">
          <div className="text-4xl mb-3"><Icon name="warning" /></div>
          <h3 className="text-base font-black text-ink mb-1">{title}</h3>
          <p className="text-sm text-gray-400 leading-relaxed">{body}</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl border border-linestrong text-sm text-gray-400 hover:text-ink hover:border-brand-200 transition-all active:scale-95"
          >
            تراجع
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl bg-red-500/80 hover:bg-red-500 text-ink font-bold text-sm transition-all active:scale-95"
          >
            تأكيد
          </button>
        </div>
      </div>
    </div>
  );
}

