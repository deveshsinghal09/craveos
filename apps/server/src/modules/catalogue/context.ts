import type { Pool } from "pg";
import { suggestionPage, type Search } from "@craveos/contracts";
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
    availability: "open" as const,
    ...(cap === null ? {} : { maxPricePaise: Math.min(cap, q.maxPricePaise ?? cap) }),
  };
  const found = await search(
    pool,
    options,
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
