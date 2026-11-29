import React from "react";

export interface DonutDatum {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  data: DonutDatum[];
  emptyText: string;
}

const R = 60;
const CIRC = 2 * Math.PI * R;

/** SVG donut خفيف بدون مكتبات خارجية. */
const DonutChart: React.FC<DonutChartProps> = ({ data, emptyText }) => {
  const total = data.reduce((s, d) => s + d.value, 0);

  if (!total) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-[#5A6A85] dark:text-[#9DB6D6]">
        {emptyText}
      </div>
    );
  }

  let offset = 0;

  return (
    <div className="flex items-center gap-6 flex-wrap justify-center">
      <svg viewBox="0 0 160 160" className="w-40 h-40 shrink-0" role="img">
        <circle
          cx="80"
          cy="80"
          r={R}
          fill="none"
          className="stroke-[#EEF4FA] dark:stroke-[#0F2E5C]"
          strokeWidth="22"
        />
        {data.map((d, i) => {
          const frac = d.value / total;
          const dash = frac * CIRC;
          const el = (
            <circle
              key={i}
              cx="80"
              cy="80"
              r={R}
              fill="none"
              stroke={d.color}
              strokeWidth="22"
              strokeDasharray={`${dash} ${CIRC - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 80 80)"
            >
              <title>{`${d.label}: ${d.value}`}</title>
            </circle>
          );
          offset += dash;
          return el;
        })}
        <text
          x="80"
          y="86"
          textAnchor="middle"
          className="fill-[#0E2A56] dark:fill-[#E8F0FB] font-black"
          fontSize="24"
        >
          {total}
        </text>
      </svg>

      <ul className="space-y-2 text-sm">
        {data.map((d, i) => (
          <li key={i} className="flex items-center gap-2">
            <span
              className="inline-block w-3 h-3 rounded-sm"
              style={{ backgroundColor: d.color }}
            />
            <span className="text-[#0E2A56] dark:text-[#E8F0FB]">{d.label}</span>
            <span className="text-[#5A6A85] dark:text-[#9DB6D6] font-semibold">
              {d.value} ({Math.round((d.value / total) * 100)}%)
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default DonutChart;
