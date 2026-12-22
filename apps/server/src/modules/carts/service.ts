import type { Pool, PoolClient } from "pg";
import { transaction } from "@craveos/database";
import type { Cart, Profile } from "@craveos/contracts";
import { dishFields, restaurantFields, type Food, type Venue } from "../catalogue/search.js";
import { readProfile } from "../profiles/service.js";
import { available, compatible, reject, type Settings } from "../policies/commerce.js";

type CartRow = { id: string; restaurant_id: string; version: number };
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
        "SELECT id,restaurant_id,version FROM carts WHERE user_id=$1 AND archived_at IS NULL FOR UPDATE",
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
export function total(items: { unitPaise: number; quantity: number }[]) {
  const sum = items.reduce((n, i) => n + i.quantity * i.unitPaise, 0);
  if (!Number.isSafeInteger(sum) || sum > 2147483647) reject("TOTAL_OUT_OF_RANGE");
  return sum;
}
export function checkFood(food: Food, p: Profile) {
  if (!compatible(food, p.diet, p.allergens)) reject("DIET_OR_ALLERGEN_CONFLICT");
}
async function view(c: PoolClient, row: CartRow | undefined, settings: Settings): Promise<Cart> {
  const items = row ? await selections(c, row.id) : [];
  return {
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
      !!row && items.length > 0 && available(await venue(c, row.restaurant_id), settings.now()),
  };
}
export type Mutation = {
  kind: "add" | "change" | "remove";
  id: string;
  dishId?: string | undefined;
  quantity?: number | undefined;
  replaceCart?: boolean;
  expectedVersion?: number | undefined;
};
export function cart(pool: Pool, user: string, settings: Settings, op?: Mutation) {
  return withCart(pool, user, async (c, p, row) => {
    if (!op) return view(c, row, settings);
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
      checkFood(food, p);
      if (!row) {
        row = (
          await c.query<CartRow>(
            "INSERT INTO carts(user_id,restaurant_id) VALUES($1,$2) RETURNING *",
            [user, restaurant.id],
          )
        ).rows[0]!;
      } else if (row.restaurant_id !== restaurant.id) {
        if (current.length && (!op.replaceCart || op.expectedVersion !== row.version))
          reject("CONFIRM_CART_REPLACEMENT");
        await c.query("DELETE FROM cart_items WHERE cart_id=$1", [row.id]);
        await c.query("UPDATE carts SET restaurant_id=$2 WHERE id=$1", [row.id, restaurant.id]);
        row.restaurant_id = restaurant.id;
      }
      const quantity =
        op.kind === "add"
          ? (previous?.quantity ?? 0) + (op.quantity ?? 1)
          : (op.quantity ?? previous!.quantity);
      if (quantity > 99) reject("QUANTITY_LIMIT");
      if (op.kind === "change" && target !== op.id) {
        if (current.some((i) => i.id === target)) reject("ITEM_ALREADY_IN_CART");
        await c.query("DELETE FROM cart_items WHERE cart_id=$1 AND dish_id=$2", [row.id, op.id]);
      }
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
    return view(c, row, settings);
  });
}
