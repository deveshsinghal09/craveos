import type { Pool, PoolClient } from "pg";
import { transaction } from "@craveos/database";
import type { Cart, Profile } from "@craveos/contracts";
import { dishFields, restaurantFields, type Food, type Venue } from "../catalogue/search.js";
import { readProfile } from "../profiles/service.js";
import { enforce, total, ceiling } from "../policies/shield.js";
import { available, reject, type Settings } from "../policies/commerce.js";

export type CartRow = {
  budget_paise: number | null;
  id: string;
  restaurant_id: string;
  version: number;
};
type Selection = Food & { quantity: number; unitPaise: number };
export async function withCart<T>(
  pool: Pool,
  user: string,
  work: (c: PoolClient, profile: Profile, row: CartRow | undefined) => Promise<T>,
) {
  return transaction(pool, async (c) => {
    // Serialize even the very first add, and keep preferences stable until checkout commits.
    await c.query("SELECT user_id FROM profiles WHERE user_id=$1 FOR UPDATE", [user]);
    const profile = await readProfile(c, user);
    const row = (
      await c.query<CartRow>(
        "SELECT id,restaurant_id,version,budget_paise FROM carts WHERE user_id=$1 AND archived_at IS NULL FOR UPDATE",
        [user],
      )
    ).rows[0];
    return work(c, profile, row);
  });
}
export async function venue(c: PoolClient, id: string) {
  const result = await c.query<Venue>(
    "SELECT " + restaurantFields + " FROM restaurants r WHERE r.id=$1 FOR SHARE",
    [id],
  );
  return result.rows[0] ?? reject("RESTAURANT_NOT_FOUND", 404);
}
export async function selections(c: PoolClient, id: string) {
  return (
    await c.query<Selection>(
      "SELECT " +
        dishFields +
        ',i.quantity,i.unit_paise AS "unitPaise",d.restaurant_id AS "restaurantId" FROM cart_items i JOIN dishes d ON i.dish_id=d.id WHERE i.cart_id=$1 ORDER BY d.id FOR SHARE OF d',
      [id],
    )
  ).rows;
}
async function view(
  c: PoolClient,
  row: CartRow | undefined,
  settings: Settings,
  p: Profile,
): Promise<Cart> {
  const items = row ? await selections(c, row.id) : [];
  const restaurant = row ? await venue(c, row.restaurant_id) : null;
  const blocked = blockReason(items, p, row?.budget_paise ?? null, restaurant?.city ?? p.city);
  return {
    budgetPaise: row?.budget_paise ?? null,
    effectiveBudgetPaise: ceiling(p, row?.budget_paise),
    blocked,
    id: row?.id ?? null,
    version: row?.version ?? 0,
    restaurantId: items.length ? row!.restaurant_id : null,
    items: items.map((d) => ({
      dishId: d.id,
      name: d.name,
      quantity: d.quantity,
      unitPaise: d.unitPaise,
      totalPaise: d.quantity * d.unitPaise,
    })),
    totalPaise: total(items),
    pricesChanged: items.some((d) => d.pricePaise !== d.unitPaise),
    available:
      !blocked && !!restaurant && items.length > 0 && available(restaurant, settings.now()),
  };
}
export type Mutation = {
  kind: "add" | "change" | "remove";
  id: string;
  dishId?: string | undefined;
  quantity?: number | undefined;
  replaceCart?: boolean;
  budgetPaise?: number | undefined;
  expectedVersion?: number | undefined;
};
export function cart(pool: Pool, user: string, settings: Settings, op?: Mutation) {
  return withCart(pool, user, async (c, p, row) => {
    if (!op) return view(c, row, settings, p);
    if (op.expectedVersion !== undefined && op.expectedVersion !== (row?.version ?? 0))
      reject("STALE_CART");
    const existing = !!row;
    const current = row ? await selections(c, row.id) : [];
    const previous = current.find((i) => i.id === op.id);
    if (op.kind !== "add" && !previous) reject("ITEM_NOT_FOUND", 404);
    if (op.kind === "remove") {
      await c.query("DELETE FROM cart_items WHERE cart_id=$1 AND dish_id=$2", [row!.id, op.id]);
    } else {
      const target = op.dishId ?? op.id;
      const food = (
        await c.query<Food>(
          "SELECT " +
            dishFields +
            ',d.restaurant_id AS "restaurantId" FROM dishes d WHERE d.id=$1 FOR SHARE',
          [target],
        )
      ).rows[0];
      if (!food) reject("DISH_NOT_FOUND", 404);
      const restaurant = await venue(c, food.restaurantId);
      if (!available(restaurant, settings.now())) reject("RESTAURANT_CLOSED");
      if (restaurant.city !== p.city) reject("CITY_MISMATCH");
      const switching = row && row.restaurant_id !== restaurant.id;
      if (
        row &&
        switching &&
        current.length &&
        (!op.replaceCart || op.expectedVersion !== row.version)
      )
        reject("CONFIRM_CART_REPLACEMENT");
      if (op.kind === "change" && target !== op.id && current.some((i) => i.id === target))
        reject("ITEM_ALREADY_IN_CART");
      const quantity =
        op.kind === "add"
          ? (previous?.quantity ?? 0) + (op.quantity ?? 1)
          : (op.quantity ?? previous!.quantity);
      const budget = initialBudget(row, op.budgetPaise);
      const remaining = switching ? [] : current.filter((i) => i.id !== op.id);
      // Validate every current price before changing any rows. Other stale snapshots still block checkout.
      enforce(
        [
          ...remaining.map((i) => ({
            ...i,
            unitPaise: Math.max(i.unitPaise, i.pricePaise),
            pricePaise: Math.max(i.unitPaise, i.pricePaise),
          })),
          { ...food, quantity, unitPaise: food.pricePaise },
        ],
        p,
        budget,
      );
      if (!row) {
        row = (
          await c.query<CartRow>(
            "INSERT INTO carts(user_id,restaurant_id,budget_paise) VALUES($1,$2,$3) RETURNING *",
            [user, restaurant.id, budget],
          )
        ).rows[0]!;
      } else {
        if (switching) {
          await c.query("DELETE FROM cart_items WHERE cart_id=$1", [row.id]);
          await c.query("UPDATE carts SET restaurant_id=$2 WHERE id=$1", [row.id, restaurant.id]);
          row.restaurant_id = restaurant.id;
        }
        if (budget !== row.budget_paise) {
          await c.query("UPDATE carts SET budget_paise=$2 WHERE id=$1", [row.id, budget]);
          row.budget_paise = budget;
        }
      }
      if (op.kind === "change" && target !== op.id)
        await c.query("DELETE FROM cart_items WHERE cart_id=$1 AND dish_id=$2", [row.id, op.id]);
      await c.query(
        `INSERT INTO cart_items(cart_id,restaurant_id,dish_id,quantity,unit_paise) VALUES($1,$2,$3,$4,$5)
 ON CONFLICT(cart_id,dish_id) DO UPDATE SET quantity=excluded.quantity,unit_paise=excluded.unit_paise`,
        [row.id, restaurant.id, target, quantity, food.pricePaise],
      );
    }
    if (!row) reject("EMPTY_CART");
    if (existing) {
      await c.query("UPDATE carts SET version=version+1 WHERE id=$1", [row.id]);
      row.version++;
    }
    return view(c, row, settings, p);
  });
}
export function initialBudget(row: CartRow | undefined, value?: number) {
  if (value !== undefined && row?.budget_paise != null && row.budget_paise !== value)
    reject("BUDGET_CHANGE_REQUIRES_APPROVAL");
  return row?.budget_paise ?? value ?? null;
}
export function changeBudget(
  pool: Pool,
  user: string,
  settings: Settings,
  input: { expectedVersion: number; budgetPaise: number | null; confirm: true },
) {
  return withCart(pool, user, async (c, p, row) => {
    if (!row || input.expectedVersion !== row.version) reject("STALE_CART");
    if (!input.confirm) reject("APPROVAL_REQUIRED");
    const items = await selections(c, row.id);
    enforce(items, p, input.budgetPaise);
    await c.query("UPDATE carts SET budget_paise=$2,version=version+1 WHERE id=$1", [
      row.id,
      input.budgetPaise,
    ]);
    await c.query(
      "INSERT INTO audit_events(user_id,action,resource_id) VALUES($1,'budget.changed',$2)",
      [user, row.id],
    );
    return view(
      c,
      { ...row, budget_paise: input.budgetPaise, version: row.version + 1 },
      settings,
      p,
    );
  });
}
export async function revalidate(c: PoolClient, user: string, p: Profile) {
  const row = (
    await c.query<CartRow>(
      "SELECT * FROM carts WHERE user_id=$1 AND archived_at IS NULL FOR UPDATE",
      [user],
    )
  ).rows[0];
  if (!row) return null;
  const items = await selections(c, row.id);
  if (!items.length) return null;
  const reason = blockReason(items, p, row.budget_paise, (await venue(c, row.restaurant_id)).city);
  await c.query(
    "INSERT INTO audit_events(user_id,action,resource_id,outcome,reason) VALUES($1,'cart.revalidate',$2,$3,$4)",
    [user, row.id, reason ? "blocked" : "allowed", reason],
  );
  return reason;
}
function blockReason(items: Selection[], p: Profile, cap: number | null, city: string) {
  if (items.length && city !== p.city) return "CITY_MISMATCH";
  try {
    enforce(items, p, cap);
    return null;
  } catch (error) {
    const code = (error as { publicCode?: string }).publicCode;
    if (!code) throw error;
    return code;
  }
}
