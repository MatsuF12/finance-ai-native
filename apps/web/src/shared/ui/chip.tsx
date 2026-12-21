import { cn } from "@/shared/utils/cn.util";

type ChipTone = "neutral" | "success" | "warning" | "danger";

interface ChipProps {
  label: string;
  tone?: ChipTone;
  className?: string;
}

export function Chip({ label, tone = "neutral", className }: ChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {label}
    </span>
  );
}

const TONE_CLASSES: Record<ChipTone, string> = {
  neutral: "bg-black/5 text-ink",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
};
