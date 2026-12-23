import { allergen, allergyInput, type Dish, type Profile } from "@craveos/contracts";
import { reject } from "./commerce.js";

type Evidence = Pick<Dish, "vegType" | "jainFriendly" | "allergens"> & {
  declared?: string[] | null;
};
export function compatible(
  d: Evidence,
  diet: Profile["diet"] = "nonveg",
  avoid: readonly string[] = [],
) {
  if (
    !Array.isArray(d.allergens) ||
    !d.allergens.every((a) => allergen.safeParse(a).success) ||
    new Set(d.allergens).size !== d.allergens.length
  )
    return false;
  // Database reads include the independently imported declaration.
  if (
    !Array.isArray(d.declared) ||
    d.declared.length !== d.allergens.length ||
    !d.allergens.every((a) => d.declared!.includes(a))
  )
    return false;
  if (!["veg", "egg", "nonveg"].includes(d.vegType) || typeof d.jainFriendly !== "boolean")
    return false;
  if (d.jainFriendly && d.vegType !== "veg") return false;
  if (d.vegType === "egg" && !d.allergens.includes("egg")) return false;
  const egg = d.vegType === "egg" || d.allergens.includes("egg");
  for (const raw of avoid) {
    const normalized = allergyInput.safeParse(raw);
    if (
      !normalized.success ||
      d.allergens.includes(normalized.data) ||
      (egg && normalized.data === "egg")
    )
      return false;
  }
  if (diet === "nonveg") return true;
  if (d.vegType === "nonveg" || d.allergens.includes("shellfish")) return false;
  if (diet === "eggetarian") return true;
  if (egg || d.vegType !== "veg") return false;
  return diet === "veg" || (diet === "jain" && d.jainFriendly === true);
}
export function ceiling(p: Profile, request?: number | null) {
  const base = p.budget === null ? null : p.budget * 100;
  return request == null ? base : base === null ? request : Math.min(base, request);
}
type Item = Evidence & { quantity: number; unitPaise: number; pricePaise: number };
export function total(items: { quantity: number; unitPaise: number }[]) {
  let sum = 0;
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99)
      reject("QUANTITY_LIMIT");
    if (!Number.isSafeInteger(item.unitPaise) || item.unitPaise <= 0) reject("INVALID_PRICE");
    sum += item.quantity * item.unitPaise;
    if (!Number.isSafeInteger(sum) || sum > 2147483647) reject("TOTAL_OUT_OF_RANGE");
  }
  return sum;
}
export function enforce(items: Item[], p: Profile, budget?: number | null) {
  for (const d of items) {
    if (!compatible(d, p.diet, p.allergens)) reject("DIET_OR_ALLERGEN_CONFLICT");
    if (d.unitPaise !== d.pricePaise) reject("PRICE_CHANGED");
  }
  const amount = total(items),
    limit = ceiling(p, budget);
  if (limit !== null && amount > limit) reject("BUDGET_EXCEEDED");
  return amount;
}
export function confirmationState(
  record: { confirmed_at: Date | null; expires_at: Date },
  now: Date,
) {
  if (record.confirmed_at) return "retry";
  return record.expires_at <= now ? "expired" : "fresh";
}
export function requireHighValueApproval(amount: number, approved?: boolean) {
  if (amount > 200000 && approved !== true) reject("CONFIRM_HIGH_VALUE");
}
