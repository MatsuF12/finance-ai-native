"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { toggleBubbleLayer } from "@/shared/utils/bubble-navigation.util";

interface AppShellState {
  assistantOpen: boolean;
  openAssistant: (origin: Element | null) => void;
  closeAssistant: () => void;
  moreOpen: boolean;
  setMoreOpen: (open: boolean) => void;
}

const AppShellContext = createContext<AppShellState | null>(null);

export function AppShellProvider({ children }: { children: ReactNode }) {
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const originRef = useRef<Element | null>(null);

  const openAssistant = useCallback((origin: Element | null) => {
    originRef.current = origin;
    toggleBubbleLayer(origin, "forward", () => setAssistantOpen(true));
  }, []);

  const closeAssistant = useCallback(() => {
    const origin = originRef.current;
    toggleBubbleLayer(origin, "back", () => setAssistantOpen(false));
    if (origin instanceof HTMLElement) origin.focus();
  }, []);

  const value = useMemo(
    () => ({ assistantOpen, openAssistant, closeAssistant, moreOpen, setMoreOpen }),
    [assistantOpen, openAssistant, closeAssistant, moreOpen],
  );
  return <AppShellContext.Provider value={value}>{children}</AppShellContext.Provider>;
}

export function useAppShell(): AppShellState {
  const value = useContext(AppShellContext);
  if (value === null) throw new Error("useAppShell must be used inside AppShellProvider");
  return value;
}
