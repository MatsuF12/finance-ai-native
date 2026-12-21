"use client";

import { AssistantComposer } from "@/domains/finance/components/assistant-composer";
import { AssistantConversations } from "@/domains/finance/components/assistant-conversations";
import { AssistantHeader } from "@/domains/finance/components/assistant-header";
import { AssistantThread } from "@/domains/finance/components/assistant-thread";
import {
  openAssistantConversation,
  removeAllAssistantConversations,
  removeAssistantConversation,
} from "@/domains/finance/hooks/use-assistant";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { useAssistantConversations } from "@/domains/finance/hooks/use-assistant-conversations";
import { useAssistantThread } from "@/domains/finance/hooks/use-assistant-thread";
import { useCards } from "@/domains/finance/hooks/use-cards";
import { storedMessageOf } from "@/domains/finance/utils/assistant-thread.util";

interface AssistantChatProps {
  token: string | null;
  variant?: "page" | "panel";
  onClose?: () => void;
}

export function AssistantChat({ token, variant = "page", onClose }: AssistantChatProps) {
  const thread = useAssistantThread(token);
  const conversations = useAssistantConversations(token);
  const { state: accounts } = useAccounts(token, "");
  const { state: cards } = useCards(token);

  async function open(id: string) {
    const outcome = await openAssistantConversation(id, token);
    if (!outcome.ok) {
      thread.setNotice(outcome.message);
      return;
    }
    thread.showConversation(outcome.value.id, outcome.value.messages.map(storedMessageOf));
  }

  async function remove(id: string) {
    if (!(await removeAssistantConversation(id, token))) {
      thread.setNotice("Não foi possível apagar a conversa.");
      return;
    }
    if (id === thread.conversationId) thread.startNewConversation();
    await conversations.reload();
  }

  async function removeAll() {
    if (!(await removeAllAssistantConversations(token))) {
      thread.setNotice("Não foi possível apagar as conversas.");
      return;
    }
    thread.startNewConversation();
    await conversations.reload();
  }

  const list = (
    <AssistantConversations
      variant={variant}
      state={conversations.state}
      activeId={thread.conversationId}
      disabled={thread.pending}
      onNew={thread.startNewConversation}
      onOpen={(id) => void open(id)}
      onRemove={(id) => void remove(id)}
      onRemoveAll={() => void removeAll()}
      onRetry={() => void conversations.reload()}
    />
  );

  const conversation = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      <AssistantHeader variant={variant} mode={thread.file === null ? "questions" : "extraction"} onClose={onClose} />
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
        pending={thread.pending}
        onCancel={thread.cancel}
        onSend={() => void thread.send().then(() => conversations.reload())}
      />
    </div>
  );

  if (variant === "page") {
    return (
      <div className="flex flex-col gap-4 lg:h-[70vh] lg:min-h-[420px] lg:flex-row">
        {list}
        {conversation}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
      <details className="rounded-lg bg-white/60 px-3 py-2 text-sm">
        <summary className="cursor-pointer font-semibold">Conversas</summary>
        <div className="mt-2">{list}</div>
      </details>
      {conversation}
    </div>
  );
}
