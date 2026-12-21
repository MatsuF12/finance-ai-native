"use client";

import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/shared/utils/cn.util";

export interface TooltipTriggerProps {
  "aria-describedby": string;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
  onKeyDown: (event: KeyboardEvent<Element>) => void;
}

interface TooltipProps {
  content: ReactNode;
  align?: "center" | "end";
  children: (trigger: TooltipTriggerProps) => ReactNode;
}

export function Tooltip({ content, align = "center", children }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <span className="relative inline-flex">
      {children({
        "aria-describedby": id,
        onMouseEnter: () => setOpen(true),
        onMouseLeave: () => setOpen(false),
        onFocus: () => setOpen(true),
        onBlur: () => setOpen(false),
        onKeyDown: (event) => {
          if (event.key === "Escape") setOpen(false);
        },
      })}
      <span
        id={id}
        role="tooltip"
        hidden={!open}
        className={cn(
          "pointer-events-none absolute bottom-full z-20 mb-2 w-max max-w-64 rounded-lg bg-ink px-3 py-2 text-xs leading-relaxed text-surface-raised shadow-soft",
          align === "center" ? "left-1/2 -translate-x-1/2" : "right-0",
        )}
      >
        {content}
      </span>
    </span>
  );
}
