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
                    ? "bg-gradient-to-l from-[#184890] to-[#3A77B5] text-white"
                    : "bg-[#F2F7FC] dark:bg-[#0F2E5C] text-[#6B7F9E] dark:text-[#7A93B8] border border-[#DEE9F5] dark:border-[#143C75]"
                }
                ${i === current ? "ring-4 ring-[#3A77B5]/25" : ""}`}
            >
              {i < current ? "✓" : i + 1}
            </div>
            <span
              className={`text-[10px] whitespace-nowrap hidden sm:block
                ${
                  i === current
                    ? "text-[#184890] dark:text-[#6E9CD2] font-bold"
                    : "text-[#6B7F9E] dark:text-[#7A93B8]"
                }`}
            >
              {label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              className={`w-10 h-px mb-4 transition-all duration-500
                ${i < current ? "bg-[#3A77B5]" : "bg-[#DEE9F5] dark:bg-[#143C75]"}`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
