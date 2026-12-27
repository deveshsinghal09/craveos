import { PassThrough } from "node:stream";
import { z } from "zod";
import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { liveSnapshot } from "@craveos/contracts";
import { actor, failure } from "../authentication/session.js";
import { orderDetail } from "../orders/service.js";
import type { Settings } from "../policies/commerce.js";

export function liveRoutes(app: FastifyInstance, pool: Pool, secure: boolean, settings: Settings) {
  const streams = new Set<() => void>();
  app.addHook("preClose", async () => {
    for (const stop of streams) stop();
  });
  const connections = new Map<string, number>();
  app.get(
    "/api/live",
    { config: { rateLimit: { max: 60, timeWindow: 60000 } } },
    async (req, reply) => {
      const user = await actor(pool, req, secure);
      const { orderId } = z.strictObject({ orderId: z.uuid().optional() }).parse(req.query);
      if (orderId) await orderDetail(pool, user, orderId, settings);
      if ((connections.get(user) ?? 0) >= 6) throw failure(429);
      connections.set(user, (connections.get(user) ?? 0) + 1);
      const stream = new PassThrough();
      let previous = "",
        beat = 0,
        timer: ReturnType<typeof setTimeout> | undefined,
        closed = false;
      const lifetime = process.env.VERCEL === "1" ? setTimeout(stop, 240000) : undefined;
      function stop() {
        if (closed) return;
        closed = true;
        streams.delete(stop);
        clearTimeout(timer);
        clearTimeout(lifetime);
        const remaining = (connections.get(user) ?? 1) - 1;
        if (remaining) connections.set(user, remaining);
        else connections.delete(user);
        stream.end();
      }
      streams.add(stop);
      reply.raw.once("close", stop);
      stream.once("close", stop);
      async function sync() {
        try {
          if (closed || stream.writableNeedDrain || (await actor(pool, req, secure)) !== user)
            return stop();
          const due = await pool.query<{ id: string }>(
            "SELECT id FROM orders WHERE user_id=$1 AND next_event_at<=$2 ORDER BY next_event_at LIMIT 25",
            [user, settings.now()],
          );
          for (const row of due.rows) await orderDetail(pool, user, row.id, settings);
          const { rows } = await pool.query(
            `
WITH owned AS (
SELECT id,simulation_rate,created_at FROM orders WHERE user_id=$1 AND
(id=$2 OR next_event_at IS NOT NULL OR id IN (SELECT id FROM orders WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 10))),
timelines AS (
SELECT o.*,jsonb_agg(jsonb_build_object('status',e.status,'occurredAt',to_char(e.occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'simulated',true) ORDER BY e.id) events
FROM owned o JOIN order_status_events e ON e.order_id=o.id GROUP BY o.id,o.simulation_rate,o.created_at)
SELECT coalesce(jsonb_agg(jsonb_build_object('orderId',id,'simulationRate',simulation_rate,'simulated',true,'events',events) ORDER BY created_at DESC,id DESC),'[]') orders,
(SELECT coalesce(jsonb_object_agg(g.id::text,concat_ws(':',c.version,(SELECT max(a.id) FROM group_activity a WHERE a.group_id=g.id),(SELECT max(e.id) FROM order_confirmations f JOIN orders o ON o.confirmation_id=f.id JOIN order_status_events e ON e.order_id=o.id WHERE f.cart_id=g.cart_id))),'{}')
FROM group_orders g JOIN group_members m ON m.group_id=g.id JOIN carts c ON c.id=g.cart_id WHERE m.user_id=$1 AND (g.completed_at IS NULL OR g.completed_at>now()-interval '1 day')) groups,
(SELECT id::text||':'||version FROM carts WHERE user_id=$1 AND archived_at IS NULL) cart FROM timelines`,
            [user, orderId ?? null],
          );
          if (closed) return;
          const payload = JSON.stringify(liveSnapshot.parse(rows[0]));
          if (payload !== previous) {
            stream.write("retry: 1500\ndata: " + payload + "\n\n");
            previous = payload;
            beat = 0;
          } else if (++beat >= 12) {
            stream.write(": alive\n\n");
            beat = 0;
          }
          timer = setTimeout(() => void sync(), 1000);
        } catch {
          stop();
        }
      }
      reply
        .header("X-Accel-Buffering", "no")
        .header("Cache-Control", "private, no-store, no-transform")
        .type("text/event-stream; charset=utf-8");
      void sync();
      return reply.send(stream);
    },
  );
}
