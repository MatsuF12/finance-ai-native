import { afterEach, describe, expect, it, vi } from "vitest";
import { createAccount } from "@/domains/finance/hooks/use-create-account";
import { createApiClient } from "@/infra/api-client";

const API_URL = "http://api.test";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useCreateAccount", () => {
  it("returns unauthenticated without a session and does not call the API", async () => {
    const fakeFetch = vi.fn();
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await createAccount({ name: "Conta", institution: "" }, null, createApiClient(API_URL));

    expect(outcome.ok).toBe(false);
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("FS-46 negative test: the create body has no parent field", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json({ id: "acc-1" }, { status: 201 }));
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await createAccount(
      { name: "Conta", institution: "Itaú" },
      "session-token",
      createApiClient(API_URL),
    );

    expect(outcome).toEqual({ ok: true });
    const [url, init] = fakeFetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${API_URL}/accounts`);
    expect(JSON.parse(String(init?.body))).toEqual({ name: "Conta", institution: "Itaú" });
  });

  it("sends a blank institution as null", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json({ id: "acc-1" }, { status: 201 }));
    vi.stubGlobal("fetch", fakeFetch);

    await createAccount({ name: "Carteira", institution: "  " }, "session-token", createApiClient(API_URL));

    const [, init] = fakeFetch.mock.calls[0] ?? [];
    expect(JSON.parse(String(init?.body))).toEqual({ name: "Carteira", institution: null });
  });

  it("reports the failure when the API rejects the account", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({ error: "bad" }, { status: 400 })),
    );

    const outcome = await createAccount({ name: "", institution: "" }, "session-token", createApiClient(API_URL));

    expect(outcome).toEqual({ ok: false, message: "Não foi possível cadastrar a conta." });
  });
});
