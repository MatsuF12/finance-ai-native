"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";
import { cn } from "@/shared/utils/cn.util";

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  missingMessage?: string;
}

export function PasswordField({ label, className, missingMessage, ...props }: PasswordFieldProps) {
  const fieldId = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={fieldId}
          type={visible ? "text" : "password"}
          className={cn(
            "w-full rounded-2xl border border-field-border bg-surface py-3 pl-4 pr-12 text-sm shadow-soft placeholder:text-muted",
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
        <button
          type="button"
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className={cn(
            "absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted",
            "transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-primary",
          )}
        >
          <NavIcon name={visible ? "eyeOff" : "eye"} className="size-4" />
        </button>
      </div>
    </div>
  );
}
