import { liveRoutes } from "./modules/simulator/live.js";
import { memoryRoutes } from "./modules/profiles/memory.js";
import { z } from "zod";
import type { Pool } from "pg";
import type { FastifyInstance } from "fastify";
import { actor, digest, secret } from "./modules/authentication/session.js";
import { authenticateRequest } from "./modules/mcp/tokens.js";
import { manageInvitation, viewGroup } from "./modules/groups/service.js";
import { sandbox } from "./modules/policies/sandbox.js";
import type { Settings } from "./modules/policies/commerce.js";
export function product(app: FastifyInstance, pool: Pool, secure: boolean, settings: Settings) {
  memoryRoutes(app, pool, secure);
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
  app.get("/api/groups", async (req) => {
    const id = await actor(pool, req, secure);
    return (
      await pool.query<{ id: string; name: string }>(
        "SELECT g.id,g.name FROM group_orders g JOIN group_members m ON m.group_id=g.id JOIN restaurants r ON r.id=g.restaurant_id WHERE m.user_id=$1 ORDER BY g.created_at DESC LIMIT 50",
        [id],
      )
    ).rows;
  });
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
