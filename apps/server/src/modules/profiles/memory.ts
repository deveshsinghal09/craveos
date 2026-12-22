import { choices, tasteMemory } from "@craveos/contracts";
import type { Pool } from "pg";
import type { FastifyInstance } from "fastify";
import { actor } from "../authentication/session.js";
import { reject } from "../policies/commerce.js";
type Line = {
  orderId: string;
  total: number;
  id: string;
  name: string;
  quantity: number;
  restaurantId: string;
  restaurant: string;
  cuisine: string;
  spice: number;
  addressId: string | null;
  label: string | null;
};
function frequencies<T extends { id: string }>(values: T[]) {
  const map = new Map<string, T & { count: number }>();
  for (const value of values) {
    const item = map.get(value.id);
    if (item) item.count++;
    else map.set(value.id, { ...value, count: 1 });
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}
export async function recall(pool: Pool, user: string) {
  const { rows } = await pool.query<{ prefs: unknown; lines: Line[] }>(
    `
WITH memory AS (SELECT * FROM taste_memory WHERE user_id=$1),
recent AS (
SELECT o.*,e.id AS seq FROM orders o JOIN order_status_events e ON e.order_id=o.id AND e.status='PLACED'
WHERE o.user_id=$1 AND e.id>coalesce((SELECT forget_through FROM memory),0)
AND NOT EXISTS(SELECT 1 FROM order_status_events x WHERE x.order_id=o.id AND x.status='CANCELLED')
ORDER BY seq DESC LIMIT 200)
SELECT (SELECT choices FROM memory) prefs,coalesce(jsonb_agg(jsonb_build_object(
'orderId',o.id,'total',o.total_paise,'id',d.id,'name',d.name,'quantity',i.quantity,'restaurantId',r.id,'restaurant',r.name,'cuisine',r.cuisine,'spice',d.spice_level,'addressId',a.id,'label',a.label
) ORDER BY o.seq DESC,d.id),'[]') lines
FROM recent o JOIN order_items i ON i.order_id=o.id JOIN dishes d ON d.id=i.dish_id JOIN restaurants r ON r.id=o.restaurant_id
JOIN order_confirmations f ON f.id=o.confirmation_id LEFT JOIN addresses a ON a.user_id=$1 AND a.id::text=f.snapshot#>>'{delivery,addressId}'`,
    [user],
  );
  const lines = rows[0]!.lines;
  const orders = [...new Map(lines.map((l) => [l.orderId, l])).values()];
  return tasteMemory.parse({
    choices: rows[0]!.prefs ?? {},
    orders: orders.length,
    spendPaise: orders.length
      ? Math.round(orders.reduce((n, l) => n + l.total, 0) / orders.length)
      : null,
    spice: lines.length ? Math.round(lines.reduce((n, l) => n + l.spice, 0) / lines.length) : null,
    dishes: frequencies(lines),
    restaurants: frequencies(orders.map((l) => ({ id: l.restaurantId, name: l.restaurant }))),
    cuisines: frequencies(orders.map((l) => ({ id: l.cuisine, name: l.cuisine }))),
    addresses: frequencies(
      orders.flatMap((l) => (l.addressId ? [{ id: l.addressId, name: l.label }] : [])),
    ),
    last: lines.filter((l) => l.orderId === orders[0]?.orderId).map((l) => l.id),
  });
}
export function memoryRoutes(app: FastifyInstance, pool: Pool, secure: boolean) {
  const path = "/api/memory";
  app.get(path, async (req) => recall(pool, await actor(pool, req, secure)));
  app.post(path, async (req) => {
    const user = await actor(pool, req, secure);
    const value = choices.parse(req.body);
    const memory = await recall(pool, user);
    for (const [id, list] of [
      [value.dishId, memory.dishes],
      [value.restaurantId, memory.restaurants],
      [value.addressId, memory.addresses],
    ] as const)
      if (id && !list.some((i) => i.id === id)) reject("UNKNOWN_PREFERENCE");
    await pool.query(
      "INSERT INTO taste_memory(user_id,choices) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET choices=excluded.choices",
      [user, value],
    );
    return recall(pool, user);
  });
  app.delete(path, async (req) => {
    const user = await actor(pool, req, secure);
    await pool.query(
      "INSERT INTO taste_memory(user_id,forget_through) SELECT $1,coalesce(max(e.id),0) FROM order_status_events e JOIN orders o ON o.id=e.order_id WHERE o.user_id=$1 ON CONFLICT(user_id) DO UPDATE SET choices='{}',forget_through=greatest(taste_memory.forget_through,excluded.forget_through)",
      [user],
    );
    return recall(pool, user);
  });
}
