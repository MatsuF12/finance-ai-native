import { tokenFor, type TestApp } from "@/app/tests/support/test-app.support";
import { buildStatementPdf } from "@/app/tests/support/statement-pdf.support";

// One expense line that balances with its total, so the audit passes and nothing needs review.
export const BALANCED_LINES = ["06/12/2026 POSTO SHELL -80,00", "Total da fatura -80,00"];

interface MessageFields {
  message?: string;
  lines?: readonly string[];
  accountId?: string | null;
}

// Sends one chat message. With lines, the PDF is attached; without them, the text alone is sent.
export async function postAssistantMessage(testApp: TestApp, userId: string, fields: MessageFields = {}) {
  const form = new FormData();
  if (fields.message !== undefined) form.append("message", fields.message);
  if (fields.lines !== undefined) {
    const bytes = buildStatementPdf(fields.lines);
    form.append("file", new File([bytes], "extrato.pdf", { type: "application/pdf" }));
  }
  if (fields.accountId) form.append("account_id", fields.accountId);
  return testApp.app.request("/assistant/messages", {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenFor(userId)}` },
    body: form,
  });
}

// The user's confirmation in chat. This is the only route that persists a chat import.
export async function confirmAssistantImport(testApp: TestApp, userId: string, importId: string) {
  return testApp.app.request(`/assistant/imports/${importId}/confirm`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenFor(userId)}` },
  });
}
