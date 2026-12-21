import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/shared/utils/cn.util";

type IconButtonTone = "accent" | "light";

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  label: string;
  icon: ReactNode;
  tone?: IconButtonTone;
}

export function IconButton({ label, icon, tone = "light", className, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-full shadow-soft",
        "transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  );
}

const TONE_CLASSES: Record<IconButtonTone, string> = {
  accent: "bg-accent text-on-accent",
  light: "bg-white text-ink",
};
