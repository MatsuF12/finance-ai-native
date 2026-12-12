import { serve, type ServerType } from "@hono/node-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, signToken, type TestApp } from "@/app/tests/support/test-app.support";

const USER = "11111111-1111-4111-8111-111111111111";

describe("FS-13: API answers over HTTP", () => {
  let server: ServerType;
  let baseUrl: string;
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
    await new Promise<void>((resolve) => {
      server = serve({ fetch: testApp.app.fetch, port: 0 }, (info) => {
        baseUrl = `http://localhost:${info.port}`;
        resolve();
      });
    });
  });

  afterAll(() =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    }).then(() => testApp.db.close()),
  );

  it("GET /health responds 200 with status ok over HTTP", async () => {
    const response = await fetch(`${baseUrl}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("FS-13 negative test: GET /accounts over HTTP answers 401 without token and 200 with token", async () => {
    const withoutToken = await fetch(`${baseUrl}/accounts`);
    const token = await signToken(USER, "a@example.com");
    const withToken = await fetch(`${baseUrl}/accounts`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(withoutToken.status).toBe(401);
    expect(withToken.status).toBe(200);
    expect(await withToken.json()).toEqual([]);
  });
});
