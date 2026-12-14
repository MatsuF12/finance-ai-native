import { serve } from "@hono/node-server";
import { createApp, createContainer, loadConfig } from "@/app";
import { createSystemClock } from "@/infra/clock";
import { createPgDb, migrate } from "@/infra/db";
import { selectObjectStorage } from "@/infra/storage";

const config = loadConfig(process.env);
const db = createPgDb(config.databaseUrl);
await migrate(db);

const storage = selectObjectStorage(config.r2);
const app = createApp(
  createContainer({
    db,
    jwtSecret: config.supabaseJwtSecret,
    storage,
    clock: createSystemClock(),
    workerSecret: config.workerSecret,
  }),
);

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`API listening on http://localhost:${info.port}`);
});
