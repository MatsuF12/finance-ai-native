import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn.util";

type ButtonVariant = "primary" | "secondary";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  loading = false,
  className,
  type = "button",
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(
        "relative inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold",
        "transition-[background-color,filter,transform] duration-150 active:scale-[0.98] motion-reduce:transform-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2",
        "focus-visible:outline-primary",
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      <span className={cn("inline-flex items-center gap-2", loading && "opacity-0")}>{children}</span>
      {loading && (
        <span
          aria-hidden="true"
          className="absolute inset-0 m-auto size-4 animate-spin-ring rounded-full border-2 border-current/25 border-t-current"
        />
      )}
    </button>
  );
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent shadow-soft hover:brightness-95",
  secondary: "bg-surface-raised text-ink shadow-soft hover:bg-surface",
};
