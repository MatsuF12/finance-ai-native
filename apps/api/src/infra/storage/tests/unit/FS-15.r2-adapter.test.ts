import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { createR2Client, createR2ObjectStorage } from "@/infra/storage";

const CREDENTIALS = { accountId: "acc123", accessKeyId: "test-key", secretAccessKey: "test-secret" };
const BUCKET = "finance-pdfs";
const KEY = "pdf/user-a/statement.pdf";
const PDF_BYTES = new TextEncoder().encode("%PDF-1.7 statement");

describe("FS-15: R2 adapter stores originals in the bucket", () => {
  it("PUTs the PDF to the bucket under the given key", async () => {
    const fake = fakeR2([{ statusCode: 200, headers: {}, body: "" }]);
    const storage = createR2ObjectStorage({
      client: createR2Client(CREDENTIALS, { requestHandler: fake.handler }),
      bucket: BUCKET,
    });

    await storage.put(KEY, PDF_BYTES, "application/pdf");

    expect(fake.requests).toHaveLength(1);
    expect(fake.requests[0]).toMatchObject({ method: "PUT", hostname: `${BUCKET}.acc123.r2.cloudflarestorage.com` });
    expect(fake.requests[0]?.path).toBe(`/${KEY}`);
    expect(fake.requests[0]?.headers["content-type"]).toBe("application/pdf");
  });

  it("GETs the stored bytes back", async () => {
    const fake = fakeR2([
      { statusCode: 200, headers: { "content-length": String(PDF_BYTES.length) }, body: PDF_BYTES },
    ]);
    const storage = createR2ObjectStorage({
      client: createR2Client(CREDENTIALS, { requestHandler: fake.handler }),
      bucket: BUCKET,
    });

    expect(await storage.get(KEY)).toEqual(PDF_BYTES);
    expect(fake.requests[0]).toMatchObject({ method: "GET", path: `/${KEY}` });
  });

  it("returns null for a key that does not exist", async () => {
    const missing = `<?xml version="1.0" encoding="UTF-8"?><Error><Code>NoSuchKey</Code><Message>missing</Message></Error>`;
    const fake = fakeR2([{ statusCode: 404, headers: { "content-type": "application/xml" }, body: missing }]);
    const storage = createR2ObjectStorage({
      client: createR2Client(CREDENTIALS, { requestHandler: fake.handler }),
      bucket: BUCKET,
    });

    expect(await storage.get(KEY)).toBeNull();
  });

  it("FS-15 negative test: a failed write rejects instead of completing silently", async () => {
    const fake = fakeR2([{ statusCode: 500, headers: {}, body: "" }]);
    const storage = createR2ObjectStorage({
      client: createR2Client(CREDENTIALS, { requestHandler: fake.handler }),
      bucket: BUCKET,
    });

    await expect(storage.put(KEY, PDF_BYTES, "application/pdf")).rejects.toThrow();
  });
});

interface FakeResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: Uint8Array | string;
}

interface RecordedRequest {
  method: string;
  hostname: string;
  path: string;
  headers: Record<string, string>;
}

// Stands in for the network: records each request and answers with the next canned response.
function fakeR2(responses: FakeResponse[]) {
  const requests: RecordedRequest[] = [];
  const handler = {
    httpHandlerConfigs: () => ({}),
    updateHttpClientConfig: () => {},
    async handle(request: RecordedRequest) {
      requests.push({
        method: request.method,
        hostname: request.hostname,
        path: request.path,
        headers: request.headers,
      });
      const next = responses.shift();
      if (next === undefined) throw new Error("no canned response left");
      return { response: { ...next, body: Readable.from([Buffer.from(next.body)]) } };
    },
  };
  return { handler, requests };
}
