import { describe, expect, it } from "vitest";
import { extractionFailureMessage } from "@/domains/finance/types/pdf-import-failure.types";

describe("mensagem de conferência divergente", () => {
  it("fala em fatura quando o PDF é de cartão", () => {
    const message = extractionFailureMessage("conferencia-divergente", true);

    expect(message).toContain("conferência da fatura");
    expect(message).not.toContain("extrato");
    expect(message).toContain("Nada foi salvo.");
  });

  it("mantém 'extrato' quando o PDF é de conta", () => {
    expect(extractionFailureMessage("conferencia-divergente", false)).toContain("conferência do extrato");
  });

  it("não altera as demais mensagens", () => {
    expect(extractionFailureMessage("no-transactions", true)).toBe(
      "Não encontramos lançamentos neste PDF. Confira se é o extrato ou a fatura certa.",
    );
  });
});
