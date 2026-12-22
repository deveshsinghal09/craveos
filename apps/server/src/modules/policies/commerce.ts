import type { Profile, Dish } from "@craveos/contracts";
export interface Point {
  lat: number;
  lng: number;
}
export interface Settings {
  speedKmh: number;
  roadFactor: number;
  now: () => Date;
  simulationRate: number;
}
export const defaults: Settings = {
  speedKmh: 24,
  roadFactor: 1.25,
  now: () => new Date(),
  simulationRate: 1,
};
export function reject(code: string, statusCode = 409): never {
  throw Object.assign(new Error(code), { statusCode, publicCode: code });
}
export function available(r: { enabled: boolean; opens: string; closes: string }, now: Date) {
  const local = new Date(now.getTime() + 330 * 60000).toISOString().slice(11, 16);
  const start = r.opens.slice(0, 5),
    end = r.closes.slice(0, 5);
  return r.enabled && (start < end ? local >= start && local < end : local >= start || local < end);
}
export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function travel(km: number, settings: Settings) {
  return Math.ceil((60 * km * settings.roadFactor) / settings.speedKmh);
}
export function compatible(
  d: Pick<Dish, "vegType" | "jainFriendly" | "allergens">,
  diet: Profile["diet"] = "nonveg",
  avoid: readonly string[] = [],
) {
  if (d.allergens.some((a) => avoid.includes(a)) || (d.vegType === "egg" && avoid.includes("egg")))
    return false;
  switch (diet) {
    case "jain":
      return d.vegType === "veg" && d.jainFriendly;
    case "veg":
      return d.vegType === "veg";
    case "eggetarian":
      return d.vegType !== "nonveg";
    case "nonveg":
      return true;
  }
}
export function page<T>(items: T[], { page, limit }: { page: number; limit: number }) {
  return { page, limit, total: items.length, items: items.slice((page - 1) * limit, page * limit) };
}
