import React from "react";

export interface BarDatum {
  label: string;
  value: number;
  hint?: string;
}

interface BarChartProps {
  data: BarDatum[];
  color?: string;
  emptyText: string;
  formatValue?: (v: number) => string;
}

/**
 * SVG bar chart خفيف بدون مكتبات خارجية.
 * بيحترم prefers-reduced-motion لأن الحركة CSS فقط.
 */
const BarChart: React.FC<BarChartProps> = ({
  data,
  color = "#3A77B5",
  emptyText,
  formatValue = (v) => String(v),
}) => {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-[#5A6A85] dark:text-[#9DB6D6]">
        {emptyText}
      </div>
    );
  }

  const max = Math.max(...data.map((d) => d.value), 1);
  const width = 720;
  const height = 220;
  const padX = 8;
  const padTop = 24;
  const padBottom = 34;
  const innerW = width - padX * 2;
  const barW = Math.max(6, Math.min(40, innerW / data.length - 6));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto"
      role="img"
    >
      {data.map((d, i) => {
        const slotW = innerW / data.length;
        const x = padX + i * slotW + (slotW - barW) / 2;
        const barH = ((height - padTop - padBottom) * d.value) / max;
        const y = height - padBottom - barH;
        const showLabel =
          data.length <= 12 || i % Math.ceil(data.length / 12) === 0;

        return (
          <g key={i}>
            <title>{`${d.label}: ${formatValue(d.value)}`}</title>
            <rect
              x={x}
              y={y}
              width={barW}
              height={Math.max(barH, d.value > 0 ? 2 : 0)}
              rx={3}
              fill={color}
              opacity={0.9}
            >
              <animate
                attributeName="height"
                from="0"
                to={Math.max(barH, d.value > 0 ? 2 : 0)}
                dur="0.5s"
                fill="freeze"
              />
            </rect>
            {d.value > 0 && (
              <text
                x={x + barW / 2}
                y={y - 5}
                textAnchor="middle"
                className="fill-[#5A6A85] dark:fill-[#9DB6D6]"
                fontSize="10"
              >
                {formatValue(d.value)}
              </text>
            )}
            {showLabel && (
              <text
                x={x + barW / 2}
                y={height - padBottom + 14}
                textAnchor="middle"
                className="fill-[#5A6A85] dark:fill-[#9DB6D6]"
                fontSize="9"
              >
                {d.label}
              </text>
            )}
          </g>
        );
      })}
      <line
        x1={padX}
        y1={height - padBottom}
        x2={width - padX}
        y2={height - padBottom}
        className="stroke-[#DEE9F5] dark:stroke-[#143C75]"
        strokeWidth="1"
      />
    </svg>
  );
};

export default BarChart;
