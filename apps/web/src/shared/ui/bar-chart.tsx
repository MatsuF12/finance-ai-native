import type { CSSProperties } from "react";
import { cn } from "@/shared/utils/cn.util";

export interface BarChartItem {
  label: string;
  value: number;
  highlighted?: boolean;
}

interface BarChartProps {
  items: readonly BarChartItem[];
  label: string;
  height?: number;
}

const BAR_SLOT = 16;
const BAR_WIDTH = 10;
const BAR_DELAY_STEP_MS = 40;
const MAX_DELAY_STEPS = 8;

export function BarChart({ items, label, height = 64 }: BarChartProps) {
  const maxValue = Math.max(...items.map((item) => item.value), 1);
  const width = items.length * BAR_SLOT;
  return (
    <svg role="img" aria-label={label} width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {items.map((item, index) => {
        const barHeight = Math.max((item.value / maxValue) * height, 2);
        const delayMs = Math.min(index, MAX_DELAY_STEPS) * BAR_DELAY_STEP_MS;
        const barStyle = { "--bar-delay": `${delayMs}ms` } as CSSProperties;
        return (
          <rect
            key={item.label}
            x={index * BAR_SLOT + (BAR_SLOT - BAR_WIDTH) / 2}
            y={height - barHeight}
            width={BAR_WIDTH}
            height={barHeight}
            rx={BAR_WIDTH / 2}
            style={barStyle}
            className={cn("animate-bar-grow", item.highlighted ? "fill-accent" : "fill-black/10")}
          >
            <title>{item.label}</title>
          </rect>
        );
      })}
    </svg>
  );
}
