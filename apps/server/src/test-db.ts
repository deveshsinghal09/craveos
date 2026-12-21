import { connectDatabase, migrate } from "@craveos/database";
import { createApp } from "./app.js";
export async function fixture() {
  const db = connectDatabase(process.env.TEST_DATABASE_URL!, () => {});
  await migrate(db.pool);
  const app = createApp(db, "silent", "https://app.example");
  const headers = { origin: "https://app.example", "x-craveos": "1" };
  return { app, pool: db.pool, headers };
}
