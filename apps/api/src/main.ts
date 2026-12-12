import { serve } from "@hono/node-server";
import { createApp, createContainer, loadConfig } from "@/app";
import { createPgDb, migrate } from "@/infra/db";

const config = loadConfig(process.env);
const db = createPgDb(config.databaseUrl);
await migrate(db);

const app = createApp(createContainer({ db, jwtSecret: config.supabaseJwtSecret }));

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`API listening on http://localhost:${info.port}`);
});
