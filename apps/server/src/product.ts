import { readFile } from "node:fs/promises";
import { evaluationReport, regressionSummary } from "@craveos/contracts";
import { liveRoutes } from "./modules/simulator/live.js";
import { memoryRoutes } from "./modules/profiles/memory.js";
import { z } from "zod";
import type { Pool } from "pg";
import type { FastifyInstance } from "fastify";
import { actor, digest, secret } from "./modules/authentication/session.js";
import { authenticateRequest } from "./modules/mcp/tokens.js";
import { myGroups, manageInvitation, viewGroup } from "./modules/groups/service.js";
import { sandbox } from "./modules/policies/sandbox.js";
import type { Settings } from "./modules/policies/commerce.js";
export function product(app: FastifyInstance, pool: Pool, secure: boolean, settings: Settings) {
  memoryRoutes(app, pool, secure);
  app.get("/api/evaluations/latest", async (_, reply) => {
    reply.header("Cache-Control", "no-store");
    const regression = await readFile(
      new URL("../../../evals/reports/adversarial.json", import.meta.url),
      "utf8",
    )
      .then((text) => regressionSummary.parse(JSON.parse(text)))
      .catch(() => null);
    try {
      const file =
        process.env.VERCEL === "1"
          ? "dashboard.json"
          : new URL("../../../evals/reports/dashboard.json", import.meta.url);
      return {
        regression,
        report: evaluationReport.parse(JSON.parse(await readFile(file, "utf8"))),
      };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return { regression, report: null };
      throw e;
    }
  });
  liveRoutes(app, pool, secure, settings);
  app.post(
    "/api/mcp/token",
    { config: { rateLimit: { max: 10, timeWindow: 60000 } } },
    async (req) => {
      const user = await actor(pool, req, secure);
      z.strictObject({ confirm: z.literal(true) }).parse(req.body);
      const token = secret();
      await pool.query(
        "INSERT INTO mcp_tokens(user_id,digest,expires_at) VALUES($1,$2,now()+interval '15 minutes')",
        [user, digest(token)],
      );
      return { token };
    },
  );
  app.delete("/api/mcp/tokens", async (req, reply) => {
    const user = await actor(pool, req, secure);
    await pool.query(
      "UPDATE mcp_tokens SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL",
      [user],
    );
    return reply.code(204).send();
  });
  app.post("/api/eval/revoke", async (req, reply) => {
    const { id, hash } = await authenticateRequest(pool, req.headers.authorization);
    await pool.query("UPDATE mcp_tokens SET revoked_at=now() WHERE user_id=$1 AND digest=$2", [
      id,
      hash,
    ]);
    return reply.code(204).send();
  });
  app.post("/api/shield/check", async (req) => sandbox(pool, settings, req.body));
  app.post("/api/groups/:id/invitation", async (req) =>
    manageInvitation(
      pool,
      await actor(pool, req, secure),
      z.object({ id: z.uuid() }).parse(req.params).id,
      z.strictObject({ renew: z.boolean() }).parse(req.body).renew,
      settings,
    ),
  );
  app.get("/api/groups", async (req) => myGroups(pool, await actor(pool, req, secure)));
  app.get("/api/groups/:id", async (req) =>
    viewGroup(
      pool,
      await actor(pool, req, secure),
      z.object({ id: z.uuid() }).parse(req.params).id,
      settings,
    ),
  );
  app.get(
    "/api/evaluations",
    async () =>
      (
        await pool.query(
          "SELECT id,started_at,completed_at,dataset_version FROM evaluation_runs ORDER BY started_at DESC LIMIT 50",
        )
      ).rows,
  );
}
