import type { PoolClient } from "pg";
import type { Profile } from "@craveos/contracts";
import { reject } from "../policies/commerce.js";
export async function activity(c: PoolClient, id: string, user: string, action: string) {
  await c.query("INSERT INTO group_activity(group_id,user_id,action) VALUES($1,$2,$3)", [
    id,
    user,
    action,
  ]);
}
export async function limits(c: PoolClient, id: string, profiles: Map<string, Profile>) {
  const costs = await c.query<{ user_id: string; amount: string }>(
    `SELECT i.user_id,sum(i.quantity::bigint*d.price_paise) amount FROM group_cart_items i JOIN dishes d ON d.id=i.dish_id WHERE group_id=$1 GROUP BY i.user_id`,
    [id],
  );
  for (const { user_id, amount } of costs.rows) {
    const profile = profiles.get(user_id) ?? reject("GROUP_NOT_FOUND", 404);
    if (profile.budget !== null && Number(amount) > profile.budget * 100)
      reject("MEMBER_BUDGET_EXCEEDED");
  }
}
export async function details(c: PoolClient, id: string, user: string) {
  const members = await c.query<{ user_id: string; host: boolean }>(
    `SELECT m.user_id,m.user_id=g.owner_id host FROM group_members m JOIN group_orders g ON g.id=m.group_id WHERE m.group_id=$1 ORDER BY m.seat`,
    [id],
  );
  const label = (uid: string) =>
    uid === user
      ? "You"
      : members.rows.find((m) => m.user_id === uid)?.host
        ? "Host"
        : "Diner " + (members.rows.findIndex((m) => m.user_id === uid) + 1);
  const contributions = (
    await c.query<{ user_id: string; dishId: string; name: string; quantity: number }>(
      `SELECT i.user_id,i.dish_id "dishId",d.name,i.quantity FROM group_cart_items i JOIN dishes d ON d.id=i.dish_id WHERE group_id=$1 ORDER BY i.dish_id,i.user_id`,
      [id],
    )
  ).rows.map(({ user_id, ...line }) => ({
    ...line,
    member: label(user_id),
    mine: user_id === user,
  }));
  const feed = (
    await c.query<{ user_id: string; action: string; at: Date }>(
      `SELECT user_id,action,at FROM group_activity WHERE group_id=$1 ORDER BY id DESC LIMIT 12`,
      [id],
    )
  ).rows.map(({ user_id, action, at }) => ({
    member: label(user_id),
    action,
    at: at.toISOString(),
  }));
  const state = await c.query<{ status: string }>(
    `SELECT e.status FROM group_orders g JOIN order_confirmations f ON f.cart_id=g.cart_id JOIN orders o ON o.confirmation_id=f.id JOIN order_status_events e ON e.order_id=o.id WHERE g.id=$1 ORDER BY e.id DESC LIMIT 1`,
    [id],
  );
  return { feed, contributions, status: state.rows[0]?.status ?? null };
}
