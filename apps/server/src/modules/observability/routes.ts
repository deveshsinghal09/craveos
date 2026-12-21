import type { FastifyInstance } from "fastify";
import type { ServiceStatus } from "@craveos/contracts";

export function registerProbes(app: FastifyInstance, probe: () => Promise<void>) {
  app.get<{ Reply: ServiceStatus }>("/health", async () => ({ status: "ok" as const }));
  app.get<{ Reply: ServiceStatus }>("/ready", async (_request, reply) => {
    reply.header("Cache-Control", "no-store");
    try {
      await probe();
      return reply.send({ status: "ready" });
    } catch {
      app.log.warn("PostgreSQL readiness check failed");
      return reply.code(503).send({ status: "unavailable" });
    }
  });
}
