import type { Pool } from "pg";
import type { Dish, Restaurant, Search, Profile, FoundDish } from "@craveos/contracts";
import {
  available,
  distance,
  travel,
  compatible,
  page,
  reject,
  type Settings,
} from "../policies/commerce.js";
import { ceiling } from "../policies/shield.js";
import { readProfile } from "../profiles/service.js";
import { centers } from "./locations.js";

export const restaurantFields =
  "r.id,CASE WHEN r.name=r.imported_name THEN r.name ELSE r.id END AS name,r.city,r.cuisine,r.lat,r.lng,r.rating::float8 AS rating,r.opens,r.closes,r.is_open AS enabled";
export const dishFields = `d.id,CASE WHEN d.name=d.imported_name THEN d.name ELSE d.id END AS name,d.declared_allergens AS declared,d.rating::float8 AS rating,d.veg_type AS "vegType",d.jain_friendly AS "jainFriendly",d.spice_level AS "spiceLevel",d.prep_minutes AS "prepMinutes",d.price_paise AS "pricePaise",ARRAY(SELECT allergen FROM dish_allergens WHERE dish_id=d.id ORDER BY allergen) AS allergens`;
export type Venue = Pick<
  Restaurant,
  "id" | "name" | "city" | "cuisine" | "rating" | "lat" | "lng" | "opens" | "closes"
> & { enabled: boolean };
export type Food = Omit<Dish, "estimatedEtaMinutes"> & {
  restaurantId: string;
  declared: string[] | null;
};
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
export async function search(
  pool: Pool,
  q: Search,
  settings: Settings,
  id?: string,
  user?: string,
  dishesOnly = false,
  rerank?: (hits: FoundDish[]) => FoundDish[],
) {
  const owner: Profile | undefined = user ? await readProfile(pool, user) : undefined;
  const active = user
    ? (
        await pool.query<{ budget_paise: number | null }>(
          "SELECT budget_paise FROM carts WHERE user_id=$1 AND archived_at IS NULL",
          [user],
        )
      ).rows[0]?.budget_paise
    : null;
  const now = settings.now();
  const venues = (
    await pool.query<Venue>(
      "SELECT " +
        restaurantFields +
        " FROM restaurants r WHERE ($1::text IS NULL OR r.id=$1) AND ($2::city IS NULL OR r.city=$2)",
      [id ?? null, q.city ?? owner?.city ?? null],
    )
  ).rows;
  if (id && !venues.length) reject("RESTAURANT_NOT_FOUND", 404);
  const foods = (
    await pool.query<Food>(
      "SELECT " +
        dishFields +
        ', d.restaurant_id AS "restaurantId" FROM dishes d WHERE d.restaurant_id=ANY($1)',
      [venues.map((v) => v.id)],
    )
  ).rows;
  const grouped = new Map<string, Food[]>();
  for (const d of foods) {
    const list = grouped.get(d.restaurantId) ?? [];
    list.push(d);
    grouped.set(d.restaurantId, list);
  }
  const results: Restaurant[] = [];
  const hits: FoundDish[] = [];
  const term = q.q?.toLowerCase() ?? "";
  let menu: Dish[] = [],
    open = false;
  for (const r of venues) {
    if (q.venueId && r.id !== q.venueId) continue;
    open = available(r, now);
    if (q.availability !== "all" && (q.availability === "open") !== open) continue;
    if (q.restaurantName && !r.name.toLowerCase().includes(q.restaurantName.toLowerCase()))
      continue;
    if (q.cuisine && q.cuisine.toLowerCase() !== r.cuisine.toLowerCase()) continue;
    if (r.rating < (q.minRating ?? 0)) continue;
    const [lat, lng] = centers[r.city];
    const km = distance(r, { lat: q.lat ?? lat, lng: q.lng ?? lng });
    if (km > (q.maxDistanceKm ?? Infinity)) continue;
    const minutes = travel(km, settings);
    const matches: Dish[] = [];
    for (const d of grouped.get(r.id) ?? []) {
      if (!r.name.toLowerCase().includes(term) && !d.name.toLowerCase().includes(term)) continue;
      if (
        !compatible(d, q.diet, q.allergens) ||
        (owner &&
          (!compatible(d, owner.diet, owner.allergens) ||
            d.pricePaise > (ceiling(owner, active) ?? Infinity)))
      )
        continue;
      if (
        d.pricePaise < (q.minPricePaise ?? 0) ||
        d.pricePaise > (q.maxPricePaise ?? Infinity) ||
        d.rating < (q.minDishRating ?? 0)
      )
        continue;
      if (q.dishIds && !q.dishIds.includes(d.id)) continue;
      if (d.spiceLevel < (q.minSpice ?? 0) || d.spiceLevel > (q.maxSpice ?? 5)) continue;
      if (q.spiceLevel !== undefined && q.spiceLevel !== d.spiceLevel) continue;
      const estimatedEtaMinutes = minutes + d.prepMinutes;
      if (estimatedEtaMinutes <= (q.maxEtaMinutes ?? Infinity))
        matches.push({ ...d, estimatedEtaMinutes });
    }
    matches.sort(
      (a, b) =>
        (q.sort === "price"
          ? a.pricePaise - b.pricePaise
          : q.sort === "eta"
            ? a.estimatedEtaMinutes - b.estimatedEtaMinutes
            : q.sort === "name"
              ? compare(a.name, b.name)
              : b.rating - a.rating) || compare(a.id, b.id),
    );
    if (dishesOnly) {
      for (const d of matches)
        hits.push({
          ...d,
          restaurantId: r.id,
          restaurantName: r.name,
          cuisine: r.cuisine,
          city: r.city,
          available: open,
          distanceKm: +km.toFixed(3),
        });
      continue;
    }
    if (id) menu = matches;
    if (matches.length)
      results.push({
        ...r,
        available: open,
        distanceKm: +km.toFixed(3),
        minPricePaise: Math.min(...matches.map((d) => d.pricePaise)),
        estimatedEtaMinutes: Math.min(...matches.map((d) => d.estimatedEtaMinutes)),
        eligibleDishCount: matches.length,
        matches: matches.slice(0, 3),
      });
  }
  if (dishesOnly) {
    hits.sort(
      (a, b) =>
        (q.sort === "price"
          ? a.pricePaise - b.pricePaise
          : q.sort === "eta"
            ? a.estimatedEtaMinutes - b.estimatedEtaMinutes
            : q.sort === "distance"
              ? a.distanceKm - b.distanceKm
              : q.sort === "name"
                ? compare(a.name, b.name)
                : b.rating - a.rating) || compare(a.id, b.id),
    );
    return page(rerank ? rerank(hits) : hits, q);
  }
  results.sort(
    (a, b) =>
      (q.sort === "price"
        ? a.minPricePaise - b.minPricePaise
        : q.sort === "eta"
          ? a.estimatedEtaMinutes - b.estimatedEtaMinutes
          : q.sort === "distance"
            ? a.distanceKm - b.distanceKm
            : q.sort === "name"
              ? compare(a.name, b.name)
              : b.rating - a.rating) || compare(a.id, b.id),
  );
  return id ? { restaurantId: id, available: open, ...page(menu, q) } : page(results, q);
}
