import { afterEach, describe, expect, it, vi } from "vitest";
import { payStatement, type StatementPaymentInput } from "@/domains/finance/hooks/use-statement-payment";
import { createApiClient } from "@/infra/api-client";

const API_URL = "http://api.test";
const CARD_ID = "11111111-1111-4111-8111-111111111111";

const payment: StatementPaymentInput = {
  cardId: CARD_ID,
  periodStart: "2026-11-05",
  paidAt: "2026-12-10",
  accountId: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useStatementPayment", () => {
  it("returns unauthenticated without a session and does not call the API", async () => {
    const fakeFetch = vi.fn();
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await payStatement(payment, null, createApiClient(API_URL));

    expect(outcome.ok).toBe(false);
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("posts the payment to the statement route of the card", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json({ id: "tx-1" }, { status: 201 }));
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await payStatement(payment, "session-token", createApiClient(API_URL));

    expect(outcome).toEqual({ ok: true });
    const [url, init] = fakeFetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${API_URL}/cards/${CARD_ID}/statements/2026-11-05/payment`);
    expect(init?.method).toBe("POST");
  });

  it("sends a null account when none is chosen, so the API uses the card's account", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json({ id: "tx-1" }, { status: 201 }));
    vi.stubGlobal("fetch", fakeFetch);

    await payStatement(payment, "session-token", createApiClient(API_URL));

    const [, init] = fakeFetch.mock.calls[0] ?? [];
    expect(JSON.parse(String(init?.body))).toEqual({ account_id: null, paid_at: "2026-12-10" });
  });

  it("maps a 409 response to the already paid message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({ error: "x" }, { status: 409 })),
    );

    const outcome = await payStatement(payment, "session-token", createApiClient(API_URL));

    expect(outcome).toEqual({ ok: false, message: "Esta fatura já foi paga." });
  });
});
