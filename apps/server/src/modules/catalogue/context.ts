import type { Pool } from "pg";
import { suggestionPage, type FoundDish, type Search } from "@craveos/contracts";
import { cart } from "../carts/service.js";
import { readProfile } from "../profiles/service.js";
import { recall } from "../profiles/memory.js";
import { rank } from "../agent/ranking.js";
import { search } from "./search.js";
import { weather, period, affinity } from "./weather.js";
import type { Settings } from "../policies/commerce.js";

export async function suggest(
  pool: Pool,
  user: string,
  q: Search,
  settings: Settings,
  forecast = weather,
) {
  const city = (await readProfile(pool, user)).city;
  const [conditions, memory] = await Promise.all([forecast(city), recall(pool, user)]);
  const when = period(settings.now());
  const context = cityContext(city, when, conditions);
  const current = await cart(pool, user, settings);
  const cap = current.remainingBudgetPaise;
  if (
    current.blocked ||
    current.pricesChanged ||
    (cap !== null && cap <= 0) ||
    (q.city && q.city !== city)
  )
    return suggestionPage.parse({ context, page: q.page, limit: q.limit, total: 0, items: [] });
  const options = {
    ...q,
    city,
    ...(cap === null ? {} : { maxPricePaise: Math.min(cap, q.maxPricePaise ?? cap) }),
  };
  const candidates = (availability: "open" | "closed") =>
    search(
      pool,
      { ...options, availability, ...(availability === "closed" ? { page: 1, limit: 50 } : {}) },
      settings,
      current.restaurantId ?? undefined,
      user,
      true,
      (dishes) =>
        rank(
          dishes,
          undefined,
          memory,
          undefined,
          (d) =>
            affinity(d.name, when, conditions) -
            (when === "late night" ? d.estimatedEtaMinutes * 0.4 : 0),
        ),
    );
  const found = await candidates("open");
  // A later idea is informational only. Never expose closed dishes as actionable picks.
  if (!found.total && q.maxEtaMinutes === undefined && q.page === 1) {
    const closed = await candidates("closed");
    const dishes = closed.items.filter((d): d is FoundDish => "restaurantName" in d);
    if (dishes.length) {
      const hours = await pool.query<{ id: string; opens: string }>(
        "SELECT id, opens FROM restaurants WHERE is_open AND id = ANY($1)",
        [dishes.map((d) => d.restaurantId)],
      );
      const openings = new Map(hours.rows.map((r) => [r.id, r.opens.slice(0, 5)]));
      const best = dishes.find((d) => openings.has(d.restaurantId));
      if (best)
        return suggestionPage.parse({
          ...found,
          context: {
            ...context,
            later: {
              dish: best.name,
              restaurant: best.restaurantName,
              opens: openings.get(best.restaurantId),
            },
          },
        });
    }
  }
  return suggestionPage.parse({ ...found, context });
}

export function cityContext(
  city: Parameters<typeof weather>[0],
  when: string,
  conditions: Awaited<ReturnType<typeof weather>>,
) {
  return {
    city,
    period: when,
    weather: conditions
      ? {
          source: "Open-Meteo",
          temperatureC: conditions.temperature_2m,
          precipitationMm: conditions.precipitation,
          asOf: new Date(conditions.time * 1000).toISOString(),
        }
      : null,
  };
}
