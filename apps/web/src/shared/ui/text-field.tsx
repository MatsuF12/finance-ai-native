import { useId, type InputHTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn.util";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  missingMessage?: string;
}

export function TextField({ label, id, className, missingMessage, ...props }: TextFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={fieldId}
        className={cn(
          "rounded-2xl border border-field-border bg-surface px-4 py-3 text-sm shadow-soft placeholder:text-muted",
          "focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          className,
        )}
        onInvalid={(event) =>
          event.currentTarget.setCustomValidity(
            missingMessage !== undefined && event.currentTarget.validity.valueMissing ? missingMessage : "",
          )
        }
        onInput={(event) => event.currentTarget.setCustomValidity("")}
        {...props}
      />
    </div>
  );
}
