import Fastify from "fastify";
import { registerProbes } from "./modules/observability/routes.js";
interface Dependencies {
  probe: () => Promise<void>;
  close: () => Promise<void>;
}
export function createApp(database: Dependencies, level = "info") {
  const app = Fastify({
    logController: new Fastify.LogController({ disableRequestLogging: true }),
    logger: {
      level,
      redact: ["req.headers.authorization", "req.headers.cookie", "password", "token"],
    },
  });
  app.addHook("onClose", async () => database.close());
  registerProbes(app, database.probe);
  return app;
}
