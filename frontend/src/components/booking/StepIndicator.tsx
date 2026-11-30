import Icon from "../ui/Icon";
// ─────────────────────────────────────────────────────────────
// src/components/booking/StepIndicator.tsx
// ─────────────────────────────────────────────────────────────

interface StepIndicatorProps {
  steps: string[];
  current: number;
}

export function StepIndicator({ steps, current }: StepIndicatorProps) {
  return (
    <div className="flex items-center justify-center gap-1.5 py-4 mb-6">
      {steps.map((label, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <div className="flex flex-col items-center gap-1">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300
                ${
                  i <= current
                    ? "bg-gradient-to-l from-brand-700 to-brand-500 text-white"
                    : "bg-soft dark:bg-softd text-faint dark:text-faintd border border-line dark:border-lined"
                }
                ${i === current ? "ring-4 ring-brand-500/25" : ""}`}
            >
              {i < current ? <Icon name="check" fixedWidth={false} /> : i + 1}
            </div>
            <span
              className={`text-[10px] whitespace-nowrap hidden sm:block
                ${
                  i === current
                    ? "text-brand-700 dark:text-brand-300 font-bold"
                    : "text-faint dark:text-faintd"
                }`}
            >
              {label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              className={`w-10 h-px mb-4 transition-all duration-500
                ${i < current ? "bg-brand-500" : "bg-line dark:bg-lined"}`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
