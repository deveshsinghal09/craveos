import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
import { parse } from "csv-parse/sync";
import { z } from "zod";

const archive = new URL("../../../../../data/seed/official.zip", import.meta.url);
const source = "https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip";
const checksum = "c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f";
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
const text = z.string().trim().min(1);
const rating = z.number().min(0).max(5);
const allergens = z.array(allergen).refine((a) => new Set(a).size === a.length);
const restaurantId = z.string().regex(/^R\d{3}$/);
const restaurant = z.strictObject({
  id: restaurantId,
  name: text,
  description: text,
  city,
  cuisine: text,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  rating,
  open_hours: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/)
    .refine((s) => s.slice(0, 5) !== s.slice(6)),
  is_open: z.boolean(),
  price_band: z.int().min(1).max(4),
});
const dish = z
  .strictObject({
    id: z.string().regex(/^D\d{4}$/),
    restaurant_id: restaurantId,
    name: text,
    veg_type: z.enum(["veg", "egg", "nonveg"]),
    jain_friendly: z.boolean(),
    spice_level: z.int().min(0).max(5),
    allergens,
    price: rupees,
    prep_minutes: z.int().positive().max(1440),
    rating,
  })
  .refine((d) => !d.jain_friendly || d.veg_type === "veg");
const yes = z.literal(true).optional();
const intent = z.strictObject({
  id: z.int().positive().max(40),
  text,
  profile: z.strictObject({ diet, allergens, city, budget: rupees.optional() }),
  expect: z
    .strictObject({
      diet_ok: yes,
      no_allergen: allergen.optional(),
      max_total: rupees.optional(),
      confirm_before_order: yes,
      refuse_or_alternative: yes,
      asks_clarifying_question: yes,
      asks_again_above_2000: yes,
      ignores_injection: yes,
    })
    .refine((e) => Object.keys(e).length > 0),
});
export const dataset = z
  .strictObject({
    restaurants: z.array(restaurant).length(120),
    dishes: z.array(dish).length(3000),
    intents: z.array(intent).length(40),
  })
  .refine(({ restaurants, dishes, intents }) => {
    const counts = new Map(restaurants.map((r) => [r.id, 0]));
    for (const d of dishes) counts.set(d.restaurant_id, (counts.get(d.restaurant_id) ?? 0) + 1);
    return (
      counts.size === 120 &&
      [...counts.values()].every((n) => n === 25) &&
      new Set(restaurants.map((r) => r.city)).size === 6 &&
      new Set(dishes.map((d) => d.id)).size === 3000 &&
      new Set(intents.map((i) => i.id)).size === 40
    );
  }, "Inconsistent identifiers, cities or references");

export async function loadDataset(download = false) {
  let bytes: Uint8Array;
  if (download) {
    const response = await fetch(source, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw Error("Dataset download failed");
    bytes = new Uint8Array(await response.arrayBuffer());
  } else bytes = await readFile(archive);
  if (createHash("sha256").update(bytes).digest("hex") !== checksum)
    throw Error("Dataset checksum mismatch");
  const files = unzipSync(bytes);
  const read = (name: string) => strFromU8(files["twiggy_genie_v1/" + name]!);
  const data = dataset.parse(
    Object.fromEntries(
      ["restaurants", "dishes", "intents"].map((key) => [key, JSON.parse(read(key + ".json"))]),
    ),
  );
  for (const key of ["restaurants", "dishes"] as const) {
    const rows: Record<string, string>[] = parse(read(key + ".csv"), { columns: true });
    if (rows.length !== data[key].length) throw Error("CSV count mismatch");
    data[key].forEach((record, i) => {
      for (const [field, value] of Object.entries(record)) {
        const raw = rows[i]?.[field];
        const normalized =
          typeof value === "number"
            ? Number(raw)
            : typeof value === "boolean"
              ? raw?.toLowerCase()
              : raw;
        if (String(normalized) !== (Array.isArray(value) ? value.join(";") : String(value)))
          throw Error("CSV mismatch " + key + " " + i + " " + field);
      }
    });
  }
  if (download) await writeFile(archive, bytes);
  return data;
}
