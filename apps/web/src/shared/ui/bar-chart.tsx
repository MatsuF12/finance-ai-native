"use client";

import { useId, useState, type CSSProperties } from "react";
import { cn } from "@/shared/utils/cn.util";
import { formatMoney } from "@/shared/utils/format.util";

export interface BarChartItem {
  label: string;
  value: number;
  highlighted?: boolean;
}

interface BarChartProps {
  items: readonly BarChartItem[];
  label: string;
  height?: number;
  formatValue?: (value: number) => string;
}

const BAR_SLOT = 16;
const BAR_WIDTH = 10;
const BAR_DELAY_STEP_MS = 40;
const MAX_DELAY_STEPS = 8;
const TOOLTIP_HALF_WIDTH = 56;

export function BarChart({ items, label, height = 64, formatValue = formatMoney }: BarChartProps) {
  const tooltipId = useId();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const maxValue = Math.max(...items.map((item) => item.value), 1);
  const width = items.length * BAR_SLOT;
  const active = activeIndex === null ? undefined : items[activeIndex];
  const tooltipLeft = activeIndex === null ? 0 : clampTooltip(activeIndex * BAR_SLOT + BAR_SLOT / 2, width);
  return (
    <div className="relative w-max" onMouseLeave={() => setActiveIndex(null)}>
      <svg role="group" aria-label={label} width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {items.map((item, index) => {
          const barHeight = Math.max((item.value / maxValue) * height, 2);
          const delayMs = Math.min(index, MAX_DELAY_STEPS) * BAR_DELAY_STEP_MS;
          const barStyle = { "--bar-delay": `${delayMs}ms` } as CSSProperties;
          return (
            <rect
              key={item.label}
              role="img"
              tabIndex={0}
              aria-label={`${item.label}: ${formatValue(item.value)}`}
              aria-describedby={tooltipId}
              x={index * BAR_SLOT + (BAR_SLOT - BAR_WIDTH) / 2}
              y={height - barHeight}
              width={BAR_WIDTH}
              height={barHeight}
              rx={BAR_WIDTH / 2}
              style={barStyle}
              onMouseEnter={() => setActiveIndex(index)}
              onFocus={() => setActiveIndex(index)}
              onBlur={() => setActiveIndex(null)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setActiveIndex(null);
              }}
              className={cn(
                "animate-bar-grow outline-none focus-visible:stroke-primary focus-visible:stroke-2",
                item.highlighted ? "fill-accent" : "fill-black/10",
              )}
            />
          );
        })}
      </svg>
      <span
        id={tooltipId}
        role="tooltip"
        hidden={active === undefined}
        style={{ left: `${tooltipLeft}px` }}
        className="pointer-events-none absolute top-0 z-20 flex w-max -translate-x-1/2 flex-col rounded-lg bg-ink px-2.5 py-1.5 text-xs text-surface-raised shadow-soft"
      >
        {active === undefined ? null : (
          <>
            <span className="font-medium">{active.label}</span>
            <span className="tabular-nums">{formatValue(active.value)}</span>
          </>
        )}
      </span>
    </div>
  );
}

function clampTooltip(center: number, width: number): number {
  return Math.min(Math.max(center, TOOLTIP_HALF_WIDTH), Math.max(width - TOOLTIP_HALF_WIDTH, TOOLTIP_HALF_WIDTH));
}
