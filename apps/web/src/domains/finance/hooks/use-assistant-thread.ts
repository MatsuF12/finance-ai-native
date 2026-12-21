import { useState } from "react";
import { askAssistant, confirmAssistantImport, discardAssistantImport } from "@/domains/finance/hooks/use-assistant";
import type { AssistantMessage, AssistantQuestion } from "@/domains/finance/types/assistant-thread.types";
import {
  confirmedMessageOf,
  dismissedMessageOf,
  errorMessageOf,
  replyMessageOf,
  userMessageOf,
} from "@/domains/finance/utils/assistant-thread.util";
import { invoiceFieldsOf } from "@/domains/finance/utils/invoice-selection.util";

const PDF_MIME = "application/pdf";

export function useAssistantThread(token: string | null) {
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [accountId, setAccountId] = useState("");
  const [cardId, setCardId] = useState("");
  const [cycle, setCycle] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const invoice = invoiceFieldsOf({ cardId, cycle });
  const invoiceMessage = file !== null && !invoice.ok ? invoice.message : null;
  const question: AssistantQuestion = {
    message: draft.trim(),
    file,
    accountId: accountId === "" ? null : accountId,
    cardId: file !== null && invoice.ok && invoice.fields !== null ? invoice.fields.card_id : null,
    statementPeriod: file !== null && invoice.ok && invoice.fields !== null ? invoice.fields.statement_period : null,
  };
  const canSend =
    !pending &&
    (question.message !== "" || file !== null) &&
    (file === null || (question.accountId !== null && invoice.ok));

  async function send() {
    if (!canSend) return;
    setMessages((current) => [...current, userMessageOf(question)]);
    setDraft("");
    setFile(null);
    setCardId("");
    setCycle("");
    setNotice(null);
    await run(question);
  }

  async function retry(message: AssistantMessage) {
    if (message.retry === null || pending) return;
    const failed = message.retry;
    setMessages((current) => current.filter((item) => item.id !== message.id));
    await run(failed);
  }

  async function confirm(message: AssistantMessage) {
    if (message.importId === null || pending) return;
    setPending(true);
    const outcome = await confirmAssistantImport(message.importId, token);
    setPending(false);
    setMessages((current) =>
      current.map((item) => (item.id === message.id ? confirmedMessageOf(item, outcome) : item)),
    );
  }

  async function dismiss(message: AssistantMessage) {
    if (message.importId === null || pending) return;
    setPending(true);
    const outcome = await discardAssistantImport(message.importId, token);
    setPending(false);
    setMessages((current) =>
      current.map((item) => {
        if (item.id !== message.id) return item;
        return outcome.ok ? dismissedMessageOf(item) : { ...item, notice: outcome.message };
      }),
    );
  }

  function attach(next: File | null) {
    if (next !== null && next.type !== PDF_MIME) {
      setNotice("Envie apenas arquivos PDF.");
      return;
    }
    setNotice(null);
    setFile(next);
  }

  function chooseAccount(id: string) {
    setAccountId(id);
    setCardId("");
    setCycle("");
  }

  function clear() {
    setMessages([]);
    setDraft("");
    setFile(null);
    setCardId("");
    setCycle("");
    setNotice(null);
  }

  async function run(payload: AssistantQuestion) {
    setPending(true);
    const outcome = await askAssistant(payload, token);
    setPending(false);
    const next = outcome.ok ? replyMessageOf(outcome.value) : errorMessageOf(outcome, payload);
    setMessages((current) => [...current, next]);
  }

  return {
    messages,
    draft,
    setDraft,
    file,
    attach,
    accountId,
    chooseAccount,
    cardId,
    setCardId,
    cycle,
    setCycle,
    invoiceMessage,
    notice,
    pending,
    canSend,
    send,
    retry,
    confirm,
    dismiss,
    clear,
  };
}
