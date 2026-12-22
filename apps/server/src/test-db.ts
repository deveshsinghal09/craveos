import type { ModelConfig } from "./modules/agent/intent.js";
import { connectDatabase, migrate } from "@craveos/database";
import { createApp } from "./app.js";
import type { Settings } from "./modules/policies/commerce.js";
export async function fixture(settings: Partial<Settings> = {}, model: ModelConfig = {}) {
  const db = connectDatabase(process.env.TEST_DATABASE_URL!, () => {});
  await migrate(db.pool);
  const app = createApp(db, "silent", "https://app.example", settings, model);
  const headers = { origin: "https://app.example", "x-craveos": "1" };
  return { app, pool: db.pool, headers };
}
