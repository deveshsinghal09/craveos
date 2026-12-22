import type { Pool, PoolClient } from "pg";
import { transaction } from "@craveos/database";
import type { Profile } from "@craveos/contracts";
import { digest, secret } from "../authentication/session.js";
import { withCart, refill, venue, selections, type CartRow } from "../carts/service.js";
import { available, reject, type Settings } from "../policies/commerce.js";
import { enforce } from "../policies/shield.js";
import { readProfile } from "../profiles/service.js";

export function createGroup(
  pool: Pool,
  user: string,
  settings: Settings,
  restaurant: string,
  budget?: number,
) {
  return transaction(pool, async (c) => {
    await c.query("SELECT user_id FROM profiles WHERE user_id=$1 FOR SHARE", [user]);
    const r = await venue(c, restaurant);
    if (r.city !== (await readProfile(c, user)).city) reject("CITY_MISMATCH");
    if (!available(r, settings.now())) reject("RESTAURANT_CLOSED");
    const invite = secret();
    const cart = (
      await c.query<CartRow>(
        "INSERT INTO carts(user_id,restaurant_id,budget_paise,archived_at) VALUES($1,$2,$3,now()) RETURNING *",
        [user, restaurant, budget],
      )
    ).rows[0]!;
    const id = (
      await c.query<{ id: string }>(
        "INSERT INTO group_orders(owner_id,restaurant_id,cart_id,invite_digest) VALUES($1,$2,$3,$4) RETURNING id",
        [user, restaurant, cart.id, digest(invite)],
      )
    ).rows[0]!.id;
    await c.query("INSERT INTO group_members(group_id,user_id) VALUES($1,$2)", [id, user]);
    return { id, invite };
  });
}
type Group = { owner_id: string; cart_id: string; completed_at: Date | null };
async function lock(c: PoolClient, id: string) {
  return (
    (await c.query<Group>("SELECT * FROM group_orders WHERE id=$1 FOR UPDATE", [id])).rows[0] ??
    reject("GROUP_NOT_FOUND", 404)
  );
}
async function members(c: PoolClient, id: string, g: Group) {
  const rows = (
    await c.query<{ user_id: string }>(
      "SELECT p.user_id FROM profiles p JOIN group_members m USING(user_id) WHERE m.group_id=$1 ORDER BY p.user_id FOR SHARE OF p",
      [id],
    )
  ).rows;
  const profiles = new Map<string, Profile>();
  for (const m of rows) profiles.set(m.user_id, await readProfile(c, m.user_id));
  const row =
    (
      await c.query<CartRow>("SELECT * FROM carts WHERE id=$1 AND user_id=$2 FOR UPDATE", [
        g.cart_id,
        g.owner_id,
      ])
    ).rows[0] ?? reject("GROUP_NOT_FOUND", 404);
  return { profiles, row };
}
export function mutate(
  pool: Pool,
  user: string,
  settings: Settings,
  id: string,
  op: { invite: string } | { dishId: string; quantity: number },
) {
  return transaction(pool, async (c) => {
    const g = await lock(c, id);
    if (g.completed_at) reject("GROUP_NOT_FOUND", 404);
    if ("invite" in op) {
      if (
        !(
          await c.query("SELECT 1 FROM group_orders WHERE id=$1 AND invite_digest=$2", [
            id,
            digest(op.invite),
          ])
        ).rowCount
      )
        reject("GROUP_NOT_FOUND", 404);
      await c.query(
        "INSERT INTO group_members(group_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
        [id, user],
      );
    }
    const { profiles, row } = await members(c, id, g);
    if (!profiles.has(user)) reject("GROUP_NOT_FOUND", 404);
    const lines = (
      await c.query<{ dish_id: string; quantity: number }>(
        "SELECT dish_id,sum(quantity)::int AS quantity FROM group_cart_items WHERE group_id=$1 AND NOT(user_id=$2 AND dish_id=$3) GROUP BY dish_id",
        [id, user, "dishId" in op ? op.dishId : ""],
      )
    ).rows;
    if ("dishId" in op && op.quantity) {
      const line = lines.find((i) => i.dish_id === op.dishId);
      if (line) line.quantity += op.quantity;
      else lines.push({ dish_id: op.dishId, quantity: op.quantity });
    }
    const state = await refill(c, row, lines, [...profiles.values()], settings);
    if ("dishId" in op) {
      await c.query(
        "DELETE FROM group_cart_items WHERE group_id=$1 AND user_id=$2 AND dish_id=$3",
        [id, user, op.dishId],
      );
      if (op.quantity)
        await c.query(
          "INSERT INTO group_cart_items(group_id,user_id,dish_id,restaurant_id,quantity) VALUES($1,$2,$3,$4,$5)",
          [id, user, op.dishId, row.restaurant_id, op.quantity],
        );
    }
    return state;
  });
}
export async function checkout<T>(
  pool: Pool,
  user: string,
  groupId: string | undefined,
  token: string | undefined,
  work: (c: PoolClient, p: Profile, row: CartRow | undefined) => Promise<T>,
) {
  if (token)
    groupId = (
      await pool.query<{ id: string }>(
        "SELECT g.id FROM group_orders g JOIN order_confirmations f ON f.cart_id=g.cart_id WHERE f.user_id=$1 AND f.id=$2",
        [user, token],
      )
    ).rows[0]?.id;
  if (!groupId) return withCart(pool, user, work);
  const id = groupId;
  return transaction(pool, async (c) => {
    const g = await lock(c, id);
    if (g.owner_id !== user || (!token && g.completed_at)) reject("GROUP_NOT_FOUND", 404);
    const { profiles, row } = await members(c, id, g);
    if (!g.completed_at) {
      const items = await selections(c, row.id);
      const r = await venue(c, row.restaurant_id);
      for (const p of profiles.values()) {
        if (r.city !== p.city) reject("CITY_MISMATCH");
        enforce(items, p, row.budget_paise);
      }
    }
    return work(c, profiles.get(user) ?? reject("GROUP_NOT_FOUND", 404), row);
  });
}

export function viewGroup(pool: Pool, user: string, id: string, settings: Settings) {
  return transaction(pool, async (c) => {
    const g = await lock(c, id);
    if (
      !(await c.query("SELECT 1 FROM group_members WHERE group_id=$1 AND user_id=$2", [id, user]))
        .rowCount
    )
      reject("GROUP_NOT_FOUND", 404);
    const { profiles, row } = await members(c, id, g);
    const r = await venue(c, row.restaurant_id);
    const lines = await selections(c, row.id);
    let totalPaise = 0;
    for (const p of profiles.values()) {
      if (!g.completed_at && p.city !== r.city) reject("CITY_MISMATCH");
      totalPaise = enforce(lines, p, row.budget_paise);
    }
    return {
      groupId: id,
      restaurantId: r.id,
      owner: user === g.owner_id,
      memberCount: profiles.size,
      completed: !!g.completed_at,
      available: !g.completed_at && available(r, settings.now()),
      version: row.version,
      totalPaise,
      budgetPaise: row.budget_paise,
      items: lines.map((i) => ({
        dishId: i.id,
        name: i.name,
        quantity: i.quantity,
        unitPaise: i.unitPaise,
        totalPaise: i.unitPaise * i.quantity,
      })),
    };
  });
}
