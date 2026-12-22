import { z } from "zod";
export const serviceStatus = z.object({ status: z.enum(["ok", "ready", "unavailable"]) });
export type ServiceStatus = z.infer<typeof serviceStatus>;
export const city = z.enum(["Bengaluru", "Hyderabad", "Pune", "Mumbai", "Delhi", "Chennai"]);
export const diet = z.enum(["veg", "jain", "eggetarian", "nonveg"]);
export const allergen = z.enum([
  "peanut",
  "tree_nut",
  "soy",
  "dairy",
  "egg",
  "gluten",
  "shellfish",
]);
export const rupees = z.int().positive().max(21474836);

export const cityInput = z
  .string()
  .trim()
  .transform((s) =>
    s.toLowerCase() === "bangalore"
      ? "Bengaluru"
      : (city.options.find((c) => c.toLowerCase() === s.toLowerCase()) ?? s),
  )
  .pipe(city);
export const allergyInput = z
  .string()
  .trim()
  .toLowerCase()
  .transform((s) =>
    s
      .replace(/[\s_-]+/g, "_")
      .replace(/^ground_?nuts?$/, "peanut")
      .replace(/^treenuts?$/, "tree_nut")
      .replace(/^(peanut|tree_nut|egg)s$/, "$1")
      .replace(/^soya$/, "soy")
      .replace(/^milk$/, "dairy"),
  )
  .pipe(allergen);
export const preferences = z.strictObject({
  city: cityInput,
  diet,
  budget: rupees.nullable(),
  allergens: z
    .array(allergyInput)
    .max(32)
    .transform((a) => [...new Set(a)].sort()),
});
export const profile = preferences.extend({ displayName: z.string().trim().min(1).max(80) });
export const address = z.strictObject({
  label: z.string().trim().min(1).max(60),
  addressLine: z.string().trim().min(1).max(300),
  city: cityInput,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export const savedAddress = address.extend({ id: z.uuid() });
export type Profile = z.output<typeof profile>;
export type Address = z.output<typeof savedAddress>;
