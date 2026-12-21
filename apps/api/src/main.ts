import { serve } from "@hono/node-server";
import { createRemoteJWKSet } from "jose";
import { createApp, createContainer, loadConfig } from "@/app";
import { createSystemClock } from "@/infra/clock";
import { createPgDb, migrate } from "@/infra/db";
import { createWorkerInference } from "@/infra/inference";
import { createPerf } from "@/infra/perf";
import { selectObjectStorage } from "@/infra/storage";
import { openDocumentRag } from "@/domains/rag";

const REQUEST_TIMEOUT_MS = 120_000;
const HEADERS_TIMEOUT_MS = 15_000;

const config = loadConfig(process.env);
const db = createPgDb(config.databaseUrl);
await migrate(db);

const perf = createPerf({ enabled: config.perfLogs });
const storage = selectObjectStorage(config.r2);
const app = createApp(
  createContainer({
    db,
    jwtKeys: createRemoteJWKSet(new URL(`${config.supabaseUrl}/auth/v1/.well-known/jwks.json`)),
    jwtIssuer: `${config.supabaseUrl}/auth/v1`,
    storage,
    clock: createSystemClock(),
    inference: createWorkerInference({ baseUrl: config.workerBaseUrl, secret: config.workerSecret, perf }),
    cronSecret: config.cronSecret,
    webOrigin: config.webOrigin,
    perf,
    documentRag: openDocumentRag(process.env),
  }),
);

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`API listening on http://localhost:${info.port}`);
});

if ("requestTimeout" in server) {
  server.requestTimeout = REQUEST_TIMEOUT_MS;
  server.headersTimeout = HEADERS_TIMEOUT_MS;
}
