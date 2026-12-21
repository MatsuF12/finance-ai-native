import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BankSelectView } from "@/domains/finance/components/bank-select";
import { createApiClient, fetchBanks } from "@/infra/api-client";

const API_URL = "http://api.test";
const BANKS = [
  { id: "itau", name: "Itaú" },
  { id: "nubank", name: "Nubank" },
];

const noop = () => undefined;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("BankSelectView", () => {
  it("shows the loading state while the bank list is fetched", () => {
    const markup = renderToStaticMarkup(
      <BankSelectView id="bank" option="" name="" state={{ status: "loading" }} onChange={noop} onRetry={noop} />,
    );

    expect(markup).toContain("Carregando bancos...");
  });

  it("shows the error with a retry button when the list fails", () => {
    const markup = renderToStaticMarkup(
      <BankSelectView id="bank" option="" name="" state={{ status: "error" }} onChange={noop} onRetry={noop} />,
    );

    expect(markup).toContain("Não foi possível carregar os bancos. Tente novamente.");
    expect(markup).toContain("Tentar de novo");
  });

  it("lists the banks with the placeholder and the Outro option", () => {
    const markup = renderToStaticMarkup(
      <BankSelectView
        id="bank"
        option=""
        name=""
        state={{ status: "ready", banks: BANKS }}
        onChange={noop}
        onRetry={noop}
      />,
    );

    expect(markup).toContain("Escolha um banco");
    expect(markup).toContain("Nubank");
    expect(markup).toContain("Outro");
    expect(markup).not.toContain("Nome do banco");
  });

  it("reveals the Nome do banco field when Outro is chosen", () => {
    const markup = renderToStaticMarkup(
      <BankSelectView
        id="bank"
        option="outro"
        name=""
        state={{ status: "ready", banks: BANKS }}
        onChange={noop}
        onRetry={noop}
      />,
    );

    expect(markup).toContain("Nome do banco");
  });
});

describe("fetchBanks", () => {
  it("does not call the API without a session", async () => {
    const fakeFetch = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fakeFetch);

    await expect(fetchBanks(createApiClient(API_URL), null)).rejects.toThrow();
    expect(fakeFetch).not.toHaveBeenCalled();
  });

  it("calls GET /banks with the bearer token and returns the list", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json(BANKS));
    vi.stubGlobal("fetch", fakeFetch);

    const banks = await fetchBanks(createApiClient(API_URL), "session-token");

    expect(banks).toEqual(BANKS);
    const [url, init] = fakeFetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${API_URL}/banks`);
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer session-token");
  });
});
