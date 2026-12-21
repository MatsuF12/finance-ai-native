"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type AnimationEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/shared/utils/cn.util";
import { FOCUSABLE_SELECTOR, nextFocusIndex } from "@/shared/utils/focus-cycle.util";

type ModalPhase = "hidden" | "open" | "closing";

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ open, title, onClose, children }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const [phase, setPhase] = useState<ModalPhase>(open ? "open" : "hidden");

  if (open && phase !== "open") setPhase("open");
  if (!open && phase === "open") setPhase("closing");

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (phase !== "open") return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panelRef.current?.querySelector<HTMLElement>("input, select, textarea")?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCloseRef.current();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      opener?.focus();
    };
  }, [phase]);

  if (phase === "hidden") return null;

  function handleTab(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab" || panelRef.current === null) return;
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    const index = items.indexOf(document.activeElement as HTMLElement);
    const atEdge = event.shiftKey ? index <= 0 : index === items.length - 1 || index === -1;
    if (!atEdge || items.length === 0) return;
    event.preventDefault();
    items[nextFocusIndex(index, items.length, event.shiftKey)]?.focus();
  }

  function handleAnimationEnd(event: AnimationEvent<HTMLDivElement>) {
    if (phase === "closing" && event.target === event.currentTarget) setPhase("hidden");
  }

  const closing = phase === "closing";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 md:items-center" onClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={handleTab}
        onAnimationEnd={handleAnimationEnd}
        className={cn(
          "relative border border-white/90 bg-glass shadow-lift max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-tile p-5 focus:outline-none md:rounded-card",
          closing ? "animate-sheet-out md:animate-panel-out" : "animate-sheet-rise md:animate-panel-in",
        )}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-black/15 md:hidden" aria-hidden="true" />
        <h2 id={titleId} className="mb-4 text-lg font-semibold">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}
