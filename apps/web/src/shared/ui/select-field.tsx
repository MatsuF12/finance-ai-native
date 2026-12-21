import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn.util";

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  children: ReactNode;
}

export function SelectField({ label, id, className, children, ...props }: SelectFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={fieldId}
        className={cn(
          "rounded-2xl border border-field-border bg-surface px-4 py-3 text-sm shadow-soft outline-none",
          "focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
