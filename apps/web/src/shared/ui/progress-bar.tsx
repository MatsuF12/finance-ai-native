import { cn } from "@/shared/utils/cn.util";

interface ProgressBarProps {
  value: number;
  label: string;
  className?: string;
}

export function ProgressBar({ value, label, className }: ProgressBarProps) {
  const percent = Math.min(Math.max(value, 0), 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn("h-2.5 w-full overflow-hidden rounded-full bg-black/10", className)}
    >
      <div className="animate-bar-grow-x h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
    </div>
  );
}
