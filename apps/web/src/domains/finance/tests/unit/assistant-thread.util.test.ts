import { describe, expect, it } from "vitest";
import {
  confirmedMessageOf,
  dismissedMessageOf,
  errorMessageOf,
  replyMessageOf,
  userMessageOf,
} from "@/domains/finance/utils/assistant-thread.util";
import type { AssistantMessage, AssistantQuestion } from "@/domains/finance/types/assistant-thread.types";

const question: AssistantQuestion = {
  message: "analise",
  file: new File(["%PDF-1.4"], "fatura.pdf", { type: "application/pdf" }),
  accountId: "acc-1",
  cardId: null,
  statementPeriod: null,
};

describe("assistant thread messages", () => {
  it("shows the user's text and the attached file name", () => {
    const message = userMessageOf(question);

    expect(message).toMatchObject({ role: "user", text: "analise", attachment: "fatura.pdf", state: "sent" });
  });

  it("waits for a confirmation only when the reply carries an import", () => {
    expect(replyMessageOf({ reply: "Oi.", importId: null , conversationId: "c-1" }).state).toBe("reply");
    expect(replyMessageOf({ reply: "Li 2 lançamentos.", importId: "imp-1" , conversationId: "c-1" })).toMatchObject({
      state: "awaiting",
      importId: "imp-1",
    });
  });

  it("keeps the question for a retry only after a transient failure", () => {
    expect(errorMessageOf({ ok: false, message: "Tente de novo.", kind: "transient" }, question).retry).toBe(question);
    expect(errorMessageOf({ ok: false, message: "Cota atingida.", kind: "quota" }, question).retry).toBeNull();
  });

  it("keeps the awaiting state when the confirmation fails, and marks it saved when it works", () => {
    const awaiting = replyMessageOf({ reply: "Li 2.", importId: "imp-1" , conversationId: "c-1" });

    expect(confirmedMessageOf(awaiting, { ok: false, message: "Falhou." })).toMatchObject({
      state: "awaiting",
      notice: "Falhou.",
    });
    expect(confirmedMessageOf(awaiting, { ok: true, message: "2 lançamento(s) confirmado(s)." })).toMatchObject({
      state: "saved",
    });
  });

  it("dismisses an import and says nothing was saved", () => {
    const dismissed: AssistantMessage = dismissedMessageOf(replyMessageOf({ reply: "Li.", importId: "imp-1" , conversationId: "c-1" }));

    expect(dismissed).toMatchObject({ state: "dismissed", notice: "Cancelado. Nada foi salvo." });
  });
});
