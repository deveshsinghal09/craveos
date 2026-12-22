import type { TasteMemory, FoundDish } from "@craveos/contracts";
export function rank(
  dishes: FoundDish[],
  taste: string | undefined,
  previous: Set<string> | TasteMemory,
  last?: TasteMemory["dishes"][number],
  context?: (dish: FoundDish) => number,
) {
  function affinity(d: FoundDish) {
    if (previous instanceof Set) return previous.has(d.id) ? 7 : 0;
    const p = previous.choices;
    const spice = last?.spice ?? p.spice ?? previous.spice;
    const spend = p.spendPaise ?? previous.spendPaise;
    const cuisine = last?.cuisine ?? p.cuisine ?? previous.cuisines[0]?.name;
    return (
      (previous.dishes.some((i) => i.id === d.id) ? 7 : 0) +
      (p.dishId === d.id ? 10 : 0) +
      ((last?.restaurantId ?? p.restaurantId ?? previous.restaurants[0]?.id) === d.restaurantId
        ? 6
        : 0) +
      (cuisine && d.cuisine?.toLowerCase() === cuisine.toLowerCase() ? (last ? 24 : 7) : 0) +
      (spice == null ? 0 : (5 - Math.abs(spice - d.spiceLevel)) * (last ? 3 : 1)) +
      (spend ? Math.max(0, 3 - (3 * Math.abs(spend - d.pricePaise)) / spend) : 0)
    );
  }
  const score = (d: FoundDish) =>
    d.rating * 10 -
    d.estimatedEtaMinutes * 0.4 -
    d.pricePaise / 5000 +
    affinity(d) +
    (context?.(d) ?? 0) +
    (taste && (d.name + " " + d.restaurantName).toLowerCase().includes(taste.toLowerCase())
      ? 15
      : 0);
  return [...dishes].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
}
export const money = (p: number) => "₹" + (p / 100).toFixed(2).replace(/\.00$/, "");
export function explain(d: FoundDish, qty: number) {
  return (
    qty +
    " × " +
    d.name +
    " from " +
    d.restaurantName +
    " costs " +
    money(d.pricePaise * qty) +
    ". Rated " +
    d.rating +
    "/5, spice " +
    d.spiceLevel +
    "/5, estimated delivery " +
    d.estimatedEtaMinutes +
    " min."
  );
}
