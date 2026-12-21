import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { z } from "zod";
import { actor, failure } from "./session.js";

// Parent-level reads. Item and message access must preserve the same owner predicate.
const lookups = {
  carts: "SELECT id, restaurant_id, version FROM carts WHERE user_id=$1 AND id=$2",
  orders:
    "SELECT id, restaurant_id, total_paise, created_at FROM orders WHERE user_id=$1 AND id=$2",
  conversations: "SELECT id, created_at FROM conversation_sessions WHERE user_id=$1 AND id=$2",
};
const params = z.strictObject({ id: z.uuid() });
export function ownerRoutes(app: FastifyInstance, pool: Pool, secure: boolean) {
  for (const [resource, query] of Object.entries(lookups)) {
    app.get("/api/" + resource + "/:id", async (req) => {
      const owner = await actor(pool, req, secure);
      const { id } = params.parse(req.params);
      const result = await pool.query(query, [owner, id]);
      if (!result.rowCount) throw failure(404);
      return result.rows[0];
    });
  }
}
