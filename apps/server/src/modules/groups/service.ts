import type { Pool, PoolClient } from "pg";
import { activity, details, limits } from "./details.js";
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
  name = "Shared meal",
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
        "INSERT INTO group_orders(owner_id,restaurant_id,cart_id,invite_digest,name,invite_until) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
        [
          user,
          restaurant,
          cart.id,
          digest(invite),
          name,
          new Date(settings.now().getTime() + 1800000),
        ],
      )
    ).rows[0]!.id;
    await c.query("INSERT INTO group_members(group_id,user_id) VALUES($1,$2)", [id, user]);
    await activity(c, id, user, "created the group");
    return { id, invite };
  });
}
type Group = {
  name: string;
  invite_until: Date | null;
  owner_id: string;
  cart_id: string;
  completed_at: Date | null;
};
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
  op:
    { invite: string } | { dishId: string; quantity: number; expectedVersion?: number | undefined },
) {
  return transaction(pool, async (c) => {
    const g = await lock(c, id);
    if (g.completed_at) reject("GROUP_NOT_FOUND", 404);
    if ("invite" in op) {
      if (
        !(
          await c.query(
            "SELECT 1 FROM group_orders WHERE id=$1 AND invite_digest=$2 AND invite_until>$3",
            [id, digest(op.invite), settings.now()],
          )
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
    if ("dishId" in op && op.expectedVersion !== undefined && op.expectedVersion !== row.version)
      reject("STALE_CART");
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
    const state = await refill(
      c,
      row,
      lines,
      [...profiles.values()].map((p) => ({ ...p, budget: null })),
      settings,
    );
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
    await limits(c, id, profiles);
    await activity(
      c,
      id,
      user,
      "invite" in op ? "joined" : op.quantity ? "updated a dish" : "removed a dish",
    );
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
      await limits(c, id, profiles);
      const items = await selections(c, row.id);
      const r = await venue(c, row.restaurant_id);
      for (const p of profiles.values()) {
        if (r.city !== p.city) reject("CITY_MISMATCH");
        enforce(items, { ...p, budget: null }, row.budget_paise);
      }
    }
    return work(
      c,
      { ...(profiles.get(user) ?? reject("GROUP_NOT_FOUND", 404)), budget: null },
      row,
    );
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

    let blocked = false;
    const totalPaise = lines.reduce((n, l) => n + l.quantity * l.unitPaise, 0);
    try {
      if (!g.completed_at) {
        await limits(c, id, profiles);
        for (const p of profiles.values()) {
          if (p.city !== r.city) reject("CITY_MISMATCH");
          enforce(lines, { ...p, budget: null }, row.budget_paise);
        }
      }
    } catch (error) {
      if (!(error as { publicCode?: string }).publicCode) throw error;
      blocked = true;
    }

    return {
      groupId: id,
      name: g.name,
      blocked,
      inviteUntil: g.invite_until?.toISOString() ?? null,
      ...(await details(c, id, user)),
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

export function manageInvitation(
  pool: Pool,
  user: string,
  id: string,
  renew: boolean,
  settings: Settings,
) {
  return transaction(pool, async (c) => {
    const g = await lock(c, id);
    if (g.owner_id !== user || g.completed_at) reject("GROUP_NOT_FOUND", 404);
    const invite = renew ? secret() : null;
    await c.query("UPDATE group_orders SET invite_digest=$1,invite_until=$2 WHERE id=$3", [
      invite ? digest(invite) : null,
      invite ? new Date(settings.now().getTime() + 1800000) : null,
      id,
    ]);
    await activity(c, id, user, renew ? "renewed the invitation" : "revoked the invitation");
    return { invite };
  });
}

export async function myGroups(pool: Pool, user: string) {
  return (
    await pool.query<{ id: string; name: string }>(
      "SELECT g.id,g.name FROM group_orders g JOIN group_members m ON m.group_id=g.id WHERE m.user_id=$1 ORDER BY g.created_at DESC,g.id DESC LIMIT 50",
      [user],
    )
  ).rows;
}
