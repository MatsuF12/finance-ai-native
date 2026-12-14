import { serve } from "@hono/node-server";
import { createApp, createContainer, loadConfig } from "@/app";
import { createPgDb, migrate } from "@/infra/db";
import { selectObjectStorage } from "@/infra/storage";

const config = loadConfig(process.env);
const db = createPgDb(config.databaseUrl);
await migrate(db);

const storage = selectObjectStorage(config.r2);
const app = createApp(createContainer({ db, jwtSecret: config.supabaseJwtSecret, storage }));

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`API listening on http://localhost:${info.port}`);
});
