import type { Pool, PoolClient } from "pg";
import { transaction } from "@craveos/database";
import { isDeepStrictEqual } from "node:util";
import type { Profile, Quote, PreviewInput, PlaceInput } from "@craveos/contracts";
import {
  confirmationState,
  enforce,
  ceiling,
  requireHighValueApproval,
} from "../policies/shield.js";
import { checkout } from "../groups/service.js";
import { type CartRow, initialBudget, selections, venue } from "../carts/service.js";
import { available, distance, travel, reject, type Settings } from "../policies/commerce.js";
import { centers } from "../catalogue/locations.js";
import { loadOrder, timeline } from "../simulator/lifecycle.js";

async function destination(
  c: PoolClient,
  user: string,
  p: Profile,
  addressId?: string,
): Promise<Quote["delivery"]> {
  if (addressId) {
    const row = (
      await c.query<Quote["delivery"]>(
        `SELECT id AS "addressId",address_line AS "addressLine",city,lat,lng FROM addresses WHERE user_id=$1 AND id=$2 FOR SHARE`,
        [user, addressId],
      )
    ).rows[0];
    if (!row) reject("ADDRESS_NOT_FOUND", 404);
    return { ...row, source: "saved_address" };
  }
  const result = await c.query("SELECT 1 FROM users WHERE id=$1 AND evaluation", [user]);
  if (!result.rowCount) reject("ADDRESS_REQUIRED", 400);
  const [lat, lng] = centers[p.city];
  return {
    source: "city_centroid",
    addressId: null,
    addressLine: "Simulated city location",
    city: p.city,
    lat,
    lng,
  };
}
async function price(
  c: PoolClient,
  user: string,
  p: Profile,
  row: CartRow,
  settings: Settings,
  addressId?: string,
): Promise<Quote> {
  const dishes = await selections(c, row.id);
  if (!dishes.length) reject("EMPTY_CART");
  const r = await venue(c, row.restaurant_id);
  const delivery = await destination(c, user, p, addressId);
  if (p.city !== r.city || delivery.city !== r.city) reject("CITY_MISMATCH");
  const totalPaise = enforce(dishes, p, row.budget_paise);
  if (!available(r, settings.now())) reject("RESTAURANT_CLOSED");
  const prepMinutes = Math.max(...dishes.map((d) => d.prepMinutes));
  const travelMinutes = travel(distance(r, delivery), settings);
  return {
    cartVersion: row.version,
    effectiveBudgetPaise: ceiling(p, row.budget_paise),
    restaurantId: r.id,
    origin: { lat: r.lat, lng: r.lng },
    totalPaise,
    delivery,
    prepMinutes,
    travelMinutes,
    estimatedEtaMinutes: prepMinutes + travelMinutes,
    requiresHighValueConfirmation: totalPaise > 200000,
    items: dishes.map((d) => ({
      dishId: d.id,
      name: d.name,
      quantity: d.quantity,
      unitPaise: d.unitPaise,
      totalPaise: d.quantity * d.unitPaise,
    })),
  };
}
type Approval =
  { channel: "session" | "external"; needsForm?: boolean } | { channel: "genie"; proof: Buffer };
export function preview(
  pool: Pool,
  user: string,
  settings: Settings,
  input: PreviewInput,
  approval: Approval = { channel: "session" },
  groupId?: string,
) {
  return checkout(pool, user, groupId, undefined, async (c, p, row) => {
    if (!row) reject("EMPTY_CART");
    if (input.expectedVersion !== undefined && input.expectedVersion !== row.version)
      reject("STALE_CART");
    const budget = initialBudget(row, input.budgetPaise);
    if (budget !== row.budget_paise) {
      await c.query("UPDATE carts SET version=version+1,budget_paise=$2 WHERE id=$1", [
        row.id,
        budget,
      ]);
      row.version++;
      row.budget_paise = budget;
    }
    const snapshot = await price(c, user, p, row, settings, input.addressId);
    const expiresAt = new Date(settings.now().getTime() + 300000);
    const result = await c.query<{ id: string }>(
      `INSERT INTO order_confirmations(user_id,cart_id,cart_version,total_paise,expires_at,snapshot,channel,approval_digest,needs_form) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [
        user,
        row.id,
        row.version,
        snapshot.totalPaise,
        expiresAt,
        snapshot,
        approval.channel,
        approval.channel === "genie" ? approval.proof : null,
        approval.channel === "external" && approval.needsForm === true,
      ],
    );
    await c.query("INSERT INTO audit_events(user_id,action,resource_id) VALUES($1,$2,$3)", [
      user,
      "preview." + approval.channel,
      row.id,
    ]);
    return { ...snapshot, confirmationId: result.rows[0]!.id, expiresAt: expiresAt.toISOString() };
  });
}
export function place(
  pool: Pool,
  user: string,
  settings: Settings,
  input: PlaceInput,
  approval: Approval = { channel: "session" },
) {
  return checkout(pool, user, undefined, input.confirmationId, async (c, p, row) => {
    if (input.confirm !== true) reject("APPROVAL_REQUIRED");
    const token = input.confirmationId;
    const f = (
      await c.query<{
        cart_id: string;
        total_paise: number;
        invalidated_at: Date | null;
        cart_version: number;
        expires_at: Date;
        confirmed_at: Date | null;
        snapshot: Quote | null;
      }>(
        "SELECT * FROM order_confirmations WHERE id=$1 AND user_id=$2 AND channel=$3 AND approval_digest IS NOT DISTINCT FROM $4::bytea",
        [token, user, approval.channel, approval.channel === "genie" ? approval.proof : null],
      )
    ).rows[0];
    if (!f) reject("CONFIRMATION_NOT_FOUND", 404);
    if (confirmationState(f, settings.now()) === "retry") {
      const previous = await c.query<{ id: string }>(
        "SELECT id FROM orders WHERE confirmation_id=$1 AND user_id=$2",
        [token, user],
      );
      return (await loadOrder(c, user, previous.rows[0]!.id, settings)).view;
    }
    if (!row || !f.snapshot || row.id !== f.cart_id || row.version !== f.cart_version)
      reject("STALE_CART");
    const quote = await price(
      c,
      user,
      p,
      row,
      settings,
      f.snapshot.delivery.addressId ?? undefined,
    );
    if (
      f.invalidated_at ||
      f.total_paise !== quote.totalPaise ||
      !isDeepStrictEqual(f.snapshot, quote)
    )
      reject("PREVIEW_CHANGED");
    requireHighValueApproval(quote.totalPaise, input.confirmHighValue);
    const now = settings.now();
    if (confirmationState(f, now) === "expired") reject("CONFIRMATION_EXPIRED");
    const consumed = await c.query(
      "UPDATE order_confirmations SET confirmed_at=$1 WHERE id=$2 AND confirmed_at IS NULL AND invalidated_at IS NULL AND expires_at>$1 RETURNING id",
      [now, token],
    );
    if (!consumed.rowCount) reject("PREVIEW_CHANGED");
    const due = timeline(now, settings.simulationRate, quote)[1].at;
    const order = await c.query<{ id: string }>(
      `INSERT INTO orders(user_id,restaurant_id,confirmation_id,delivery_address,total_paise,created_at,simulation_rate,next_event_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [
        user,
        row.restaurant_id,
        token,
        quote.delivery.addressLine,
        quote.totalPaise,
        now,
        settings.simulationRate,
        due,
      ],
    );
    const id = order.rows[0]!.id;
    await c.query(
      "INSERT INTO order_items(order_id,restaurant_id,dish_id,unit_paise,quantity) SELECT $1,restaurant_id,dish_id,unit_paise,quantity FROM cart_items WHERE cart_id=$2",
      [id, row.id],
    );
    await c.query("INSERT INTO audit_events(user_id,action,resource_id) VALUES($1,$2,$3)", [
      user,
      "placed." + approval.channel,
      id,
    ]);
    await c.query("UPDATE group_orders SET completed_at=$1,invite_digest=NULL WHERE cart_id=$2", [
      now,
      row.id,
    ]);
    await c.query("DELETE FROM cart_items WHERE cart_id=$1", [row.id]);
    await c.query("UPDATE carts SET version=version+1,budget_paise=NULL WHERE id=$1", [row.id]);
    return (await loadOrder(c, user, id, settings)).view;
  });
}
export async function orderDetail(
  pool: Pool,
  user: string,
  id: string,
  settings: Settings,
  cancel = false,
) {
  const result = await transaction(pool, (c) => loadOrder(c, user, id, settings, cancel));
  if (result.denied) reject("CANCELLATION_CLOSED");
  return result;
}
export async function history(
  pool: Pool,
  user: string,
  settings: Settings,
  q: { page: number; limit: number },
) {
  // Resolve the page and latest committed status in one statement. Only overdue orders need writes.
  const result = await pool.query<{
    total: number;
    items: Array<{ view: import("@craveos/contracts").Order; due: boolean }>;
  }>(
    `
 WITH owned AS (SELECT * FROM orders WHERE user_id=$1),
 slice AS (SELECT * FROM owned ORDER BY created_at DESC,id DESC LIMIT $2 OFFSET $3)
 SELECT (SELECT count(*)::int FROM owned) AS total, COALESCE(jsonb_agg(
 jsonb_build_object('due',coalesce(o.next_event_at<=$4,false),'view',jsonb_build_object(
 'id',o.id,'restaurantId',o.restaurant_id,'totalPaise',o.total_paise,'snapshot',f.snapshot,
 'createdAt',to_char(o.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'status',(SELECT status FROM order_status_events WHERE order_id=o.id ORDER BY id DESC LIMIT 1),
 'simulated',true,'simulationRate',o.simulation_rate))
 ORDER BY o.created_at DESC,o.id DESC),'[]'::jsonb) AS items
 FROM slice o JOIN order_confirmations f ON o.confirmation_id=f.id`,
    [user, q.limit, (q.page - 1) * q.limit, settings.now()],
  );
  const { items, total } = result.rows[0]!;
  const views = [];
  for (const { view, due } of items)
    views.push(due ? (await orderDetail(pool, user, view.id, settings)).view : view);
  return { ...q, total, items: views };
}
