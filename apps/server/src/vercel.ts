import type { IncomingMessage, ServerResponse } from "node:http";
import { readConfig } from "@craveos/config";
import { connectDatabase } from "@craveos/database";
import { configure } from "./modules/agent/intent.js";
import { cleanup } from "./modules/mcp/tokens.js";
import { createApp } from "./app.js";

const env = readConfig(process.env);
const db = connectDatabase(env.DATABASE_URL, () => app.log.error("Pool error"));
const app = createApp(
  db,
  env.LOG_LEVEL,
  env.WEB_ORIGIN,
  {
    speedKmh: env.DELIVERY_SPEED_KMH,
    roadFactor: env.ROAD_FACTOR,
    simulationRate: env.SIMULATION_RATE,
  },
  configure(env),
);
const ready = app.ready();
let nextCleanup = 0;
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await ready;
  if (Date.now() > nextCleanup) {
    nextCleanup = Date.now() + 900000;
    await cleanup(db.pool).catch(() => app.log.error("Session cleanup failed"));
  }
  await new Promise<void>((resolve) => {
    res.once("finish", resolve);
    res.once("close", resolve);
    app.server.emit("request", req, res);
  });
}
