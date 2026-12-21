import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchAccounts } from "@/domains/finance/hooks/use-accounts";
import { MOCK_ACCESS_TOKEN } from "@/shared/config/mock-auth.config";

async function loadMockClient() {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("NEXT_PUBLIC_MOCK_AUTH", "1");
  const { createApiClient } = await import("@/infra/api-client");
  const { API_URL } = await import("@/shared/config/app.config");
  return createApiClient(API_URL);
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("fetchAccounts in dev:mock", () => {
  it("reports an error instead of a ready list, without calling fetch", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json([]));
    vi.stubGlobal("fetch", fakeFetch);
    const client = await loadMockClient();

    const state = await fetchAccounts("", MOCK_ACCESS_TOKEN, client);

    expect(state).toEqual({ status: "error", message: "Não foi possível carregar as contas." });
    expect(fakeFetch).not.toHaveBeenCalled();
  });
});
