import type { FoundDish } from "@craveos/contracts";
export function rank(dishes: FoundDish[], taste: string | undefined, previous: Set<string>) {
  const score = (d: FoundDish) =>
    d.rating * 10 -
    d.estimatedEtaMinutes * 0.4 -
    d.pricePaise / 5000 +
    (previous.has(d.id) ? 7 : 0) +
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
