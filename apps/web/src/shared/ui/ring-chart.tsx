"use client";

import type { CSSProperties, ReactNode } from "react";
import { Tooltip, type TooltipTriggerProps } from "@/shared/ui/tooltip";

interface RingChartProps {
  percent: number;
  label: string;
  size?: number;
  strokeWidth?: number;
  tooltip?: ReactNode;
}

export function RingChart({ percent, label, size = 80, strokeWidth = 8, tooltip }: RingChartProps) {
  const clamped = Math.min(Math.max(percent, 0), 100);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);
  const center = size / 2;
  const arcStyle = { "--ring-c": `${circumference}`, "--ring-off": `${offset}` } as CSSProperties;
  const renderRing = (trigger?: TooltipTriggerProps) => (
    <svg
      role="img"
      aria-label={`${label}: ${clamped}%`}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      tabIndex={trigger === undefined ? undefined : 0}
      {...trigger}
    >
      <circle cx={center} cy={center} r={radius} strokeWidth={strokeWidth} fill="none" className="stroke-black/10" />
      <circle
        cx={center}
        cy={center}
        r={radius}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        fill="none"
        className="animate-ring-sweep stroke-accent"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={arcStyle}
        transform={`rotate(-90 ${center} ${center})`}
      />
    </svg>
  );
  if (tooltip === undefined) return renderRing();
  return <Tooltip content={tooltip}>{(trigger) => renderRing(trigger)}</Tooltip>;
}
