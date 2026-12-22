import type { Pool, PoolClient } from "pg";
import { transaction } from "@craveos/database";
import type { Quote, Status, Order } from "@craveos/contracts";
import { reject, type Settings } from "../policies/commerce.js";
export function timeline(
  start: Date,
  rate: number,
  quote: Pick<Quote, "prepMinutes" | "estimatedEtaMinutes">,
) {
  const end = (minutes: number) => new Date(start.getTime() + Math.round((minutes * 60000) / rate));
  // Acceptance and preparation start fall inside the preparation estimate.
  return [
    { status: "PLACED", at: start },
    { status: "ACCEPTED", at: end(Math.min(1, quote.prepMinutes / 4)) },
    { status: "PREPARING", at: end(Math.min(2, quote.prepMinutes / 2)) },
    { status: "OUT_FOR_DELIVERY", at: end(quote.prepMinutes) },
    { status: "DELIVERED", at: end(quote.estimatedEtaMinutes) },
  ] as const;
}
type Stored = {
  id: string;
  created_at: Date;
  restaurant_id: string;
  total_paise: number;
  simulation_rate: number;
  snapshot: Quote | null;
  next_event_at: Date | null;
};
type Event = { status: Status; occurred_at: Date; simulated: boolean };
export async function loadOrder(
  c: PoolClient,
  user: string,
  id: string,
  settings: Settings,
  cancel = false,
) {
  const order = (
    await c.query<Stored>(
      `SELECT o.*,f.snapshot FROM orders o JOIN order_confirmations f ON f.id=o.confirmation_id
 WHERE o.id=$1 AND o.user_id=$2 FOR UPDATE OF o`,
      [id, user],
    )
  ).rows[0];
  if (!order) reject("ORDER_NOT_FOUND", 404);
  const now = settings.now();
  const events = (
    await c.query<Event>(
      "SELECT status,occurred_at,simulated FROM order_status_events WHERE order_id=$1 ORDER BY id",
      [id],
    )
  ).rows;
  const insert = async (status: Status, at: Date) => {
    await c.query(
      "INSERT INTO order_status_events(order_id,status,simulated,occurred_at) VALUES($1,$2,true,$3)",
      [id, status, at],
    );
    events.push({ status, occurred_at: at, simulated: true });
  };
  let next: Date | null = null;
  if (order.snapshot && events.at(-1)?.status !== "CANCELLED") {
    const steps = timeline(order.created_at, order.simulation_rate, order.snapshot);
    for (const step of steps.slice(events.length)) {
      if (step.at > now) {
        next = step.at;
        break;
      }
      await insert(step.status, step.at);
    }
  }
  const current = events.at(-1)?.status;
  const denied = cancel && current !== "PLACED" && current !== "ACCEPTED";
  if (cancel && !denied) {
    await insert("CANCELLED", now);
    next = null;
  }
  if (next?.getTime() !== order.next_event_at?.getTime())
    await c.query("UPDATE orders SET next_event_at=$1 WHERE id=$2", [next, id]);
  const view: Order = {
    id,
    createdAt: order.created_at.toISOString(),
    restaurantId: order.restaurant_id,
    totalPaise: order.total_paise,
    status: events.at(-1)!.status,
    simulationRate: order.simulation_rate,
    simulated: true,
    snapshot: order.snapshot,
  };
  return {
    view,
    denied,
    events: {
      orderId: id,
      simulated: true,
      simulationRate: order.simulation_rate,
      events: events.map((e) => ({
        status: e.status,
        occurredAt: e.occurred_at.toISOString(),
        simulated: e.simulated,
      })),
    },
  };
}
export async function sweepOrders(pool: Pool, settings: Settings) {
  const { rows } = await pool.query<{ id: string; user_id: string }>(
    "SELECT id,user_id FROM orders WHERE next_event_at<=$1 ORDER BY next_event_at,id LIMIT 50",
    [settings.now()],
  );
  for (const row of rows)
    await transaction(pool, (c) => loadOrder(c, row.user_id, row.id, settings));
  await pool.query("DELETE FROM order_confirmations WHERE confirmed_at IS NULL AND expires_at<$1", [
    settings.now(),
  ]);
}
