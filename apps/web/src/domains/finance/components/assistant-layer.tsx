"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AssistantChat } from "@/domains/finance/components/assistant-chat";
import { PanelIcon } from "@/domains/finance/components/assistant-icons";
import { useAppShell } from "@/shared/ui/app-shell/app-shell-context";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";
import { IconButton } from "@/shared/ui/icon-button";
import { cn } from "@/shared/utils/cn.util";

interface AssistantLayerProps {
  token: string | null;
}

const FULL_PAGE_ROUTE = "/assistant";

export function AssistantLayer({ token }: AssistantLayerProps) {
  const pathname = usePathname();
  const { assistantOpen, openAssistant, closeAssistant } = useAppShell();
  const panelRef = useRef<HTMLElement>(null);
  const fullPage = pathname === FULL_PAGE_ROUTE;
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!assistantOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeAssistant();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [assistantOpen, closeAssistant]);

  useEffect(() => {
    if (!assistantOpen) return;
    panelRef.current?.querySelector<HTMLInputElement>('input[type="text"]')?.focus();
  }, [assistantOpen]);

  // Em /assistant a página já monta a lista e a conversa; o painel não pode montar outra cópia.
  if (fullPage) return null;

  return (
    <>
      {assistantOpen ? (
        <button
          type="button"
          aria-label="Fechar assistente"
          onClick={closeAssistant}
          className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
        />
      ) : null}
      {assistantOpen ? null : (
        <button
          type="button"
          onClick={(event) => openAssistant(event.currentTarget)}
          className={cn(
            "fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full bg-accent px-5 py-3",
            "text-sm font-semibold text-on-accent shadow-lift md:inline-flex lg:hidden",
          )}
        >
          <NavIcon name="sparkle" className="size-5" />
          Assistente
        </button>
      )}
      <aside
        ref={panelRef}
        aria-label="Assistente"
        className={cn(
          "assistant-glow flex-col overflow-hidden",
          "fixed inset-x-0 bottom-0 top-14 z-50 rounded-t-tile animate-sheet-rise",
          "md:inset-x-auto md:bottom-4 md:right-4 md:top-auto md:max-h-[70vh] md:w-[360px] md:rounded-panel md:animate-panel-in",
          "lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)] lg:z-auto lg:max-h-none lg:shrink-0 lg:rounded-panel lg:border-l lg:border-black/5 lg:animate-none",
          "transition-[width] motion-reduce:transition-none",
          collapsed ? "lg:w-16" : "lg:w-[340px]",
          "xl:top-6 xl:h-[calc(100vh-3rem)]",
          assistantOpen ? "flex" : "hidden lg:flex",
        )}
      >
        <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-black/15 lg:hidden" />
        <div className={cn("hidden shrink-0 p-2 lg:flex", collapsed ? "lg:justify-center" : "lg:justify-end")}>
          <IconButton
            label={collapsed ? "Expandir assistente" : "Minimizar assistente"}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((current) => !current)}
            icon={<PanelIcon direction={collapsed ? "left" : "right"} />}
            className="cursor-pointer motion-reduce:transition-none"
          />
        </div>
        <div className={cn("flex min-h-0 flex-1 flex-col", collapsed && "lg:hidden")}>
          <AssistantChat token={token} variant="panel" onClose={closeAssistant} />
        </div>
      </aside>
    </>
  );
}
