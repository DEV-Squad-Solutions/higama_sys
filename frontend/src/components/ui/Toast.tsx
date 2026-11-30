import Icon from "./Icon";
import type { IconName } from "./Icon";
// ─────────────────────────────────────────────────────────────
// src/components/ui/Toast.tsx
// نظام توستر خفيف بدون مكتبات — success / error / warning / info
// ─────────────────────────────────────────────────────────────
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

export type ToastType = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const ICONS: Record<ToastType, IconName> = {
  success: "confirmed",
  error: "cancel",
  info: "help",
  warning: "warning",
};

const STYLES: Record<ToastType, string> = {
  success:
    "border-brand-500/45 bg-white/95 dark:bg-cardd/95 text-ink dark:text-inkinv",
  error:
    "border-red-500/45 bg-white/95 dark:bg-cardd/95 text-[#B4232F] dark:text-red-300",
  info:
    "border-brand-700/40 bg-white/95 dark:bg-cardd/95 text-ink dark:text-inkinv",
  warning:
    "border-amber-500/50 bg-white/95 dark:bg-cardd/95 text-amber-700 dark:text-amber-200",
};

const AUTO_DISMISS_MS = 4000;
const MAX_VISIBLE = 3;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, type: ToastType = "info") => {
      const id = ++idRef.current;
      setToasts((list) => [...list.slice(-(MAX_VISIBLE - 1)), { id, message, type }]);
      window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Toaster container */}
      <div
        aria-live="polite"
        role="status"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-full max-w-md px-3 flex flex-col items-center gap-2 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast-pop pointer-events-auto w-full flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-2xl backdrop-blur-md ${STYLES[t.type]}`}
          >
            <span className="text-base flex-shrink-0"><Icon name={ICONS[t.type]} /></span>
            <span className="flex-1 leading-relaxed">{t.message}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="opacity-50 hover:opacity-100 text-lg leading-none flex-shrink-0"
              aria-label="إغلاق"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

export default ToastProvider;