import type { CSSProperties } from "react";

interface RingChartProps {
  percent: number;
  label: string;
  size?: number;
  strokeWidth?: number;
}

export function RingChart({ percent, label, size = 80, strokeWidth = 8 }: RingChartProps) {
  const clamped = Math.min(Math.max(percent, 0), 100);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);
  const center = size / 2;
  const arcStyle = { "--ring-c": `${circumference}`, "--ring-off": `${offset}` } as CSSProperties;
  return (
    <svg role="img" aria-label={`${label}: ${clamped}%`} width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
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
}
