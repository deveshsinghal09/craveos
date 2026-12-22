import type { ModelConfig } from "./modules/agent/intent.js";
import { defaults, type Settings } from "./modules/policies/commerce.js";
import { sweepOrders } from "./modules/simulator/lifecycle.js";
import { registerApi } from "./api.js";
import type { Pool } from "pg";
import Fastify from "fastify";
import { registerProbes } from "./modules/observability/routes.js";
interface Dependencies {
  pool?: Pool;
  probe: () => Promise<void>;
  close: () => Promise<void>;
}
export function createApp(
  database: Dependencies,
  level = "info",
  origin = "http://localhost:3000",
  options: Partial<Settings> = {},
  model: ModelConfig = {},
) {
  const app = Fastify({
    bodyLimit: 65536,
    logController: new Fastify.LogController({ disableRequestLogging: true }),
    logger: {
      level,
      redact: [
        "req.headers.authorization",
        "req.headers.cookie",
        "password",
        "token",
        "req.body",
        "res.headers",
        "authorization",
        "cookie",
        "invite",
        "approvalKey",
        "confirmationId",
        "*.password",
        "*.token",
        "*.approvalKey",
        "*.confirmationId",
        "*.invite",
      ],
    },
  });
  app.addHook("onClose", async () => database.close());
  registerProbes(app, database.probe);
  if (database.pool) registerApi(app, database.pool, origin, { ...defaults, ...options }, model);
  if (database.pool) {
    const pool = database.pool;
    let running: Promise<void> | undefined;
    const timer = setInterval(() => {
      if (!running)
        running = sweepOrders(pool, { ...defaults, ...options })
          .catch(() => app.log.error("Order simulator sweep failed"))
          .finally(() => {
            running = undefined;
          });
    }, 5000);
    timer.unref();
    app.addHook("onClose", async () => {
      clearInterval(timer);
      await running;
    });
  }
  return app;
}
