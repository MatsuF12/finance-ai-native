import { describe, expect, it } from "vitest";
import { newRequestId, normalizeRoute, withRequestId } from "@/infra/api-client/request-trace.util";

const API_URL = "http://api.test";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("normalizeRoute", () => {
  it("keeps GET /budget/overview as a static route, with or without a query", () => {
    expect(normalizeRoute(`${API_URL}/budget/overview`)).toBe("/budget/overview");
    expect(normalizeRoute(`${API_URL}/budget/overview?competence_month=2026-12`)).toBe("/budget/overview");
  });

  it("replaces ids, dates and enum values with :param", () => {
    expect(normalizeRoute(`${API_URL}/transactions/leg-9f1c-secret`)).toBe("/transactions/:param");
    expect(normalizeRoute(`${API_URL}/cards/card-7/statements/2026-12-05`)).toBe("/cards/:param/statements/:param");
    expect(normalizeRoute(`${API_URL}/budget/categories/transport`)).toBe("/budget/categories/:param");
  });

  it("drops the query and hash entirely", () => {
    expect(normalizeRoute(`${API_URL}/accounts?institution=Nubank#top`)).toBe("/accounts");
  });

  it("returns a fixed marker for a URL it cannot parse", () => {
    expect(normalizeRoute("not a url")).toBe("/:unparsed");
  });
});

describe("withRequestId", () => {
  it("keeps the Request's own headers when init has none, as fetch does", () => {
    const request = new Request(`${API_URL}/accounts`, {
      headers: { Authorization: "Bearer request-sentinel", "Content-Type": "application/json" },
    });

    const sent = new Request(request, withRequestId(request, undefined, "id-1"));

    expect(sent.headers.get("Authorization")).toBe("Bearer request-sentinel");
    expect(sent.headers.get("Content-Type")).toBe("application/json");
    expect(sent.headers.get("X-Request-ID")).toBe("id-1");
  });

  it("uses init.headers when present, replacing the Request's headers as fetch does", () => {
    const request = new Request(`${API_URL}/accounts`, { headers: { Authorization: "Bearer request-sentinel" } });

    const sent = new Request(request, withRequestId(request, { headers: { "Content-Type": "text/plain" } }, "id-2"));

    expect(sent.headers.get("Authorization")).toBeNull();
    expect(sent.headers.get("Content-Type")).toBe("text/plain");
    expect(sent.headers.get("X-Request-ID")).toBe("id-2");
  });

  it("adds only X-Request-ID for a string URL without headers", () => {
    const sent = withRequestId(`${API_URL}/accounts`, undefined, "id-3");

    expect([...new Headers(sent.headers).keys()]).toEqual(["x-request-id"]);
    expect(new Headers(sent.headers).get("X-Request-ID")).toBe("id-3");
  });
});

describe("newRequestId", () => {
  it("returns a UUID v4 and a different value each call", () => {
    const first = newRequestId();
    const second = newRequestId();

    expect(first).toMatch(UUID_V4);
    expect(second).toMatch(UUID_V4);
    expect(first).not.toBe(second);
  });
});
