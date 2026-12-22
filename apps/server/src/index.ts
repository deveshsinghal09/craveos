import { configure } from "./modules/agent/intent.js";
import { cleanup } from "./modules/mcp/tokens.js";
import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { readConfig } from "@craveos/config";
import { connectDatabase } from "@craveos/database";
import { createApp } from "./app.js";

config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });
const env = readConfig(process.env);
const database = connectDatabase(env.DATABASE_URL, () => app.log.error("PostgreSQL pool error"));
const app = createApp(
  database,
  env.LOG_LEVEL,
  env.WEB_ORIGIN,
  {
    speedKmh: env.DELIVERY_SPEED_KMH,
    roadFactor: env.ROAD_FACTOR,
    simulationRate: env.SIMULATION_RATE,
  },
  configure(env),
);
const sweep = setInterval(() => {
  void cleanup(database.pool).catch(() => app.log.error("Session cleanup failed"));
}, 900000);
sweep.unref();
app.addHook("onClose", async () => {
  clearInterval(sweep);
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    void app.close();
  });
try {
  await app.listen({ host: env.HOST, port: env.PORT });
} catch {
  app.log.error("Server failed to listen");
  await app.close();
  process.exitCode = 1;
}
