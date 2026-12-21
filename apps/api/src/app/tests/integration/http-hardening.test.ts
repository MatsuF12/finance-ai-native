import { describe, expect, it } from "vitest";
import {
  callApi,
  createTestApp,
  signToken,
  TEST_CRON_SECRET,
  TEST_WEB_ORIGIN,
  USER_A,
} from "@/app/tests/support/test-app.support";
import { MAX_PDF_UPLOAD_BYTES } from "@/domains/finance";

describe("HTTP hardening: CORS, headers, body limits, cron failures", () => {
  it("answers the preflight of the exact web origin with the headers the web client sends", async () => {
    const testApp = await createTestApp();

    const response = await testApp.app.request("/imports/batch/confirm", {
      method: "OPTIONS",
      headers: {
        Origin: TEST_WEB_ORIGIN,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,content-type,idempotency-key",
      },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(TEST_WEB_ORIGIN);
    expect(response.headers.get("Access-Control-Allow-Headers")?.toLowerCase()).toContain("idempotency-key");
    expect(response.headers.get("Access-Control-Allow-Headers")?.toLowerCase()).toContain("authorization");
    expect(response.headers.get("Access-Control-Allow-Credentials")).toBeNull();
  });

  it("allows PATCH from the exact web origin in the preflight", async () => {
    const testApp = await createTestApp();

    const response = await testApp.app.request("/accounts/x", {
      method: "OPTIONS",
      headers: {
        Origin: TEST_WEB_ORIGIN,
        "Access-Control-Request-Method": "PATCH",
        "Access-Control-Request-Headers": "authorization,content-type",
      },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(TEST_WEB_ORIGIN);
    expect(
      response.headers
        .get("Access-Control-Allow-Methods")
        ?.split(",")
        .map((m) => m.trim()),
    ).toContain("PATCH");
  });

  it("allows DELETE from the exact web origin in the preflight", async () => {
    const testApp = await createTestApp();

    const response = await testApp.app.request("/imports/x", {
      method: "OPTIONS",
      headers: {
        Origin: TEST_WEB_ORIGIN,
        "Access-Control-Request-Method": "DELETE",
        "Access-Control-Request-Headers": "authorization,content-type",
      },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(TEST_WEB_ORIGIN);
    expect(
      response.headers
        .get("Access-Control-Allow-Methods")
        ?.split(",")
        .map((m) => m.trim()),
    ).toContain("DELETE");
  });

  it("grants no cross-origin access to any other origin", async () => {
    const testApp = await createTestApp();

    const response = await testApp.app.request("/accounts", {
      headers: { Origin: "https://evil.example.com" },
    });

    expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("marks every response no-store and frames denied", async () => {
    const testApp = await createTestApp();

    const response = await testApp.app.request("/accounts");

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
    expect(response.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("refuses a JSON body over the limit before the route runs", async () => {
    const testApp = await createTestApp();
    const oversized = JSON.stringify({ name: "x".repeat(300 * 1024) });

    const response = await testApp.app.request("/accounts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await signToken(USER_A, "a@example.com")}`,
        "Content-Type": "application/json",
      },
      body: oversized,
    });

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "payload-too-large" });
  });

  it("refuses an upload over the PDF limit with the file-too-large error", async () => {
    const testApp = await createTestApp();
    const body = new Uint8Array(MAX_PDF_UPLOAD_BYTES + 128 * 1024);

    const response = await testApp.app.request("/imports", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await signToken(USER_A, "a@example.com")}`,
        "Content-Type": "multipart/form-data; boundary=x",
      },
      body,
    });

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "file-too-large" });
  });

  it("blocks a cron route after repeated wrong secrets, and still accepts the right one", async () => {
    const testApp = await createTestApp();
    const attempt = (secret: string) =>
      testApp.app.request("/summaries/generate", { method: "POST", headers: { "x-cron-secret": secret } });

    for (let index = 0; index < 10; index++) {
      expect((await attempt("wrong")).status).toBe(401);
    }
    expect((await attempt("wrong")).status).toBe(429);

    const valid = await attempt(TEST_CRON_SECRET);
    expect(valid.status).not.toBe(401);
    expect(valid.status).not.toBe(429);
  });

  it("keeps the failure count shared through Postgres, so every instance sees the block", async () => {
    const testApp = await createTestApp();
    const attempt = () =>
      testApp.app.request("/budget/close", { method: "POST", headers: { "x-cron-secret": "wrong" } });

    for (let index = 0; index < 10; index++) await attempt();

    const rows = await testApp.db.query(`SELECT key, failures FROM auth_failure`);
    expect(rows).toEqual([{ key: "budget.close:unknown", failures: 10 }]);
  });

  it("still lets a signed-in user through the authenticated routes", async () => {
    const testApp = await createTestApp();

    const response = await callApi(testApp, USER_A, "GET", "/accounts");

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
