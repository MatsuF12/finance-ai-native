import { tokenFor, type TestApp } from "@/app/tests/support/test-app.support";
import { buildStatementPdf } from "@/app/tests/support/statement-pdf.support";

export const BALANCED_LINES = ["06/12/2026 POSTO SHELL -80,00", "Total da fatura -80,00"];

interface MessageFields {
  message?: string;
  lines?: readonly string[];
  accountId?: string | null;
  conversationId?: string;
}

export async function postAssistantMessage(testApp: TestApp, userId: string, fields: MessageFields = {}) {
  const form = new FormData();
  if (fields.message !== undefined) form.append("message", fields.message);
  if (fields.lines !== undefined) {
    const bytes = buildStatementPdf(fields.lines);
    form.append("file", new File([bytes], "extrato.pdf", { type: "application/pdf" }));
  }
  if (fields.accountId) form.append("account_id", fields.accountId);
  if (fields.conversationId) form.append("conversation_id", fields.conversationId);
  return testApp.app.request("/assistant/messages", {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenFor(userId)}` },
    body: form,
  });
}

export async function confirmAssistantImport(testApp: TestApp, userId: string, importId: string) {
  return testApp.app.request(`/assistant/imports/${importId}/confirm`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenFor(userId)}` },
  });
}
