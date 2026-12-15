import { afterEach, describe, expect, it, vi } from "vitest";
import {
  confirmLineCounterpart,
  markLineReviewed,
  saveImportReview,
  toReviewLines,
} from "@/domains/finance/hooks/use-import-review";
import { createApiClient } from "@/infra/api-client";
import type { ImportLine } from "@/domains/finance/types/finance-api.types";

const API_URL = "http://api.test";
const IMPORT_ID = "44444444-4444-4444-8444-444444444444";
const LINE_ID = "55555555-5555-4555-8555-555555555555";

afterEach(() => {
  vi.unstubAllGlobals();
});

const line: ImportLine = {
  id: LINE_ID,
  line_position: 1,
  purchase_date: "2026-12-06",
  description: "POSTO SHELL",
  amount: "-80.00",
  flagged: true,
  reviewed: false,
  suggested_category: "transport",
  category: null,
  counterpart_account_id: null,
  counterpart_name: null,
  counterpart_status: "none",
};

describe("useImportReview", () => {
  it("shows the edited category over the stored one", () => {
    const [row] = toReviewLines([line], { [LINE_ID]: "housing" });

    expect(row?.category).toBe("housing");
    expect(row?.suggestedCategory).toBe("transport");
  });

  it("saves the category edits before completing the import", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json({ id: IMPORT_ID }));
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await saveImportReview(IMPORT_ID, { [LINE_ID]: "food" }, "session-token", createApiClient(API_URL));

    expect(outcome).toEqual({ ok: true });
    const [putUrl, putInit] = fakeFetch.mock.calls[0] ?? [];
    const [completeUrl, completeInit] = fakeFetch.mock.calls[1] ?? [];
    expect(String(putUrl)).toBe(`${API_URL}/imports/${IMPORT_ID}/lines/${LINE_ID}/category`);
    expect(putInit?.method).toBe("PUT");
    expect(String(completeUrl)).toBe(`${API_URL}/imports/${IMPORT_ID}/complete`);
    expect(completeInit?.method).toBe("POST");
  });

  it("FS-27 negative test: saving calls only the category and complete routes, never the assistant", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json({ id: IMPORT_ID }));
    vi.stubGlobal("fetch", fakeFetch);

    await saveImportReview(IMPORT_ID, { [LINE_ID]: "food" }, "session-token", createApiClient(API_URL));

    const urls = fakeFetch.mock.calls.map(([url]) => String(url));
    expect(urls.every((url) => !url.includes("assistant"))).toBe(true);
  });

  it("reports a failure when the import cannot complete", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({ error: "review-pending" }, { status: 409 })),
    );

    const outcome = await saveImportReview(IMPORT_ID, {}, "session-token", createApiClient(API_URL));

    expect(outcome.ok).toBe(false);
  });

  it("marks a flagged line as reviewed through its review route", async () => {
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json({ id: IMPORT_ID, lines: [] }));
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await markLineReviewed(IMPORT_ID, LINE_ID, "session-token", createApiClient(API_URL));

    expect(outcome).toEqual({ ok: true, value: { id: IMPORT_ID, lines: [] } });
    const [url, init] = fakeFetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${API_URL}/imports/${IMPORT_ID}/lines/${LINE_ID}/review`);
    expect(init?.method).toBe("POST");
  });

  it("FS-47 negative test: confirming a counterpart calls only the counterpart route, with the chosen account", async () => {
    const ACCOUNT_ID = "66666666-6666-4666-8666-666666666666";
    const fakeFetch = vi.fn<typeof fetch>(async () => Response.json({ id: IMPORT_ID, lines: [] }));
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await confirmLineCounterpart(
      IMPORT_ID,
      LINE_ID,
      ACCOUNT_ID,
      "session-token",
      createApiClient(API_URL),
    );

    expect(outcome.ok).toBe(true);
    expect(fakeFetch).toHaveBeenCalledOnce();
    const [url, init] = fakeFetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`${API_URL}/imports/${IMPORT_ID}/lines/${LINE_ID}/counterpart`);
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(String(init?.body))).toEqual({ counterpart_account_id: ACCOUNT_ID });
  });

  it("does not call the API to mark a line without a session", async () => {
    const fakeFetch = vi.fn();
    vi.stubGlobal("fetch", fakeFetch);

    const outcome = await markLineReviewed(IMPORT_ID, LINE_ID, null, createApiClient(API_URL));

    expect(outcome.ok).toBe(false);
    expect(fakeFetch).not.toHaveBeenCalled();
  });
});
