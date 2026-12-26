import { z } from "zod";
import { centers } from "./locations.js";
type City = keyof typeof centers;
const condition = z.object({
  time: z.int(),
  temperature_2m: z.number().min(-90).max(65),
  precipitation: z.number().min(0),
});
type Weather = z.infer<typeof condition> | null;
export function weatherClient(request: typeof fetch) {
  const cache = new Map<City, { until: number; result: Promise<Weather> }>();
  async function current(city: City): Promise<Weather> {
    const [latitude, longitude] = centers[city];
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: "temperature_2m,precipitation",
      timeformat: "unixtime",
    }).toString();
    try {
      const res = await request(url, { signal: AbortSignal.timeout(2200), redirect: "error" });
      if (!res.ok) return null;
      const data = condition.parse((await res.json()).current);
      return Math.abs(Date.now() - data.time * 1000) < 3600000 ? data : null;
    } catch {
      return null;
    }
  }
  return function weather(city: City) {
    const hit = cache.get(city);
    if (hit && hit.until > Date.now()) return hit.result;
    const result = current(city);
    const entry = { result, until: Date.now() + 600000 };
    cache.set(city, entry);
    void result.then((v) => {
      if (!v) entry.until = Date.now() + 60000;
    });
    return result;
  };
}
export const weather = weatherClient(fetch);
export function period(date: Date) {
  const hour = new Date(date.getTime() + 19800000).getUTCHours();
  return hour < 5 || hour >= 22
    ? "late night"
    : hour < 11
      ? "breakfast"
      : hour < 16
        ? "lunch"
        : hour < 19
          ? "evening"
          : "dinner";
}
export function affinity(name: string, when: string, w: Weather) {
  let score = 0;
  if (when === "breakfast" && /idli|poha|upma|dosa|coffee|paratha|tea|chai/i.test(name))
    score += 20;
  if (when === "evening" && /chaat|samosa|vada|tea|coffee/i.test(name)) score += 10;
  if (w?.precipitation && /samosa|vada|pav bhaji|pakor|chai|tea|soup|coffee|kachori/i.test(name))
    score += 24;
  if (
    w &&
    w.temperature_2m >= 32 &&
    /quinoa salad|fruit custard|rasmalai|lassi|juice|lemonade|shake|ice cream|kulfi|buttermilk|chaas/i.test(
      name,
    )
  )
    score += 24;
  return score;
}
