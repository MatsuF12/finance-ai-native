"use client";

import { AssistantComposer } from "@/domains/finance/components/assistant-composer";
import { AssistantHeader } from "@/domains/finance/components/assistant-header";
import { AssistantThread } from "@/domains/finance/components/assistant-thread";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { useAssistantThread } from "@/domains/finance/hooks/use-assistant-thread";
import { useCards } from "@/domains/finance/hooks/use-cards";
import { cn } from "@/shared/utils/cn.util";

interface AssistantChatProps {
  token: string | null;
  variant?: "page" | "panel";
  onClose?: () => void;
}

export function AssistantChat({ token, variant = "page", onClose }: AssistantChatProps) {
  const thread = useAssistantThread(token);
  const { state: accounts } = useAccounts(token, "");
  const { state: cards } = useCards(token);
  return (
    <div className={cn("flex min-h-0 flex-col gap-3", variant === "page" ? "h-[70vh] min-h-[420px]" : "flex-1 p-4")}>
      <AssistantHeader
        variant={variant}
        mode={thread.file === null ? "questions" : "extraction"}
        onClose={onClose}
        onClear={thread.clear}
      />
      <AssistantThread
        messages={thread.messages}
        pending={thread.pending}
        onPick={thread.setDraft}
        onConfirm={thread.confirm}
        onDismiss={thread.dismiss}
        onRetry={thread.retry}
      />
      {thread.notice === null ? null : (
        <p role="alert" className="text-xs text-danger">
          {thread.notice}
        </p>
      )}
      <AssistantComposer
        draft={thread.draft}
        onDraftChange={thread.setDraft}
        file={thread.file}
        onAttach={thread.attach}
        accounts={accounts}
        accountId={thread.accountId}
        onAccountChange={thread.chooseAccount}
        cards={cards}
        invoice={{
          cardId: thread.cardId,
          cycle: thread.cycle,
          message: thread.invoiceMessage,
          onCardChange: thread.setCardId,
          onCycleChange: thread.setCycle,
        }}
        canSend={thread.canSend}
        onSend={() => void thread.send()}
      />
    </div>
  );
}
