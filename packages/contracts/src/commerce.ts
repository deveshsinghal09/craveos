import { z } from "zod";
import { city, cityInput, diet, allergen, preferences } from "./base.js";
export const paging = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
const money = z.int().nonnegative().max(2147483647);
const price = z.coerce.number().int().nonnegative().max(2147483647);
export const searchQuery = paging
  .extend({
    q: z.string().trim().min(1).max(100).optional(),
    city: cityInput.optional(),
    cuisine: z.string().trim().min(1).max(60).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    diet: diet.optional(),
    allergens: z
      .string()
      .max(256)
      .transform((v) => v.split(","))
      .pipe(preferences.shape.allergens)
      .optional(),
    minPricePaise: price.optional(),
    maxPricePaise: price.optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    minDishRating: z.coerce.number().min(0).max(5).optional(),
    spiceLevel: z.coerce.number().int().min(0).max(5).optional(),
    maxEtaMinutes: z.coerce.number().int().positive().optional(),
    maxDistanceKm: z.coerce.number().positive().optional(),
    availability: z.enum(["open", "closed", "all"]).default("open"),
    sort: z.enum(["rating", "price", "eta", "distance", "name"]).default("rating"),
  })
  .refine(
    (q) =>
      (q.lat === undefined) === (q.lng === undefined) &&
      (q.minPricePaise ?? 0) <= (q.maxPricePaise ?? Infinity),
  );
export const dishView = z.object({
  id: z.string(),
  name: z.string(),
  pricePaise: money,
  rating: z.number(),
  vegType: z.enum(["veg", "egg", "nonveg"]),
  jainFriendly: z.boolean(),
  allergens: z.array(allergen),
  spiceLevel: z.int(),
  prepMinutes: z.int(),
  estimatedEtaMinutes: z.int(),
});
export const restaurantView = z.object({
  id: z.string(),
  name: z.string(),
  city,
  cuisine: z.string(),
  rating: z.number(),
  lat: z.number(),
  lng: z.number(),
  opens: z.string(),
  closes: z.string(),
  available: z.boolean(),
  distanceKm: z.number(),
  estimatedEtaMinutes: z.int(),
  minPricePaise: money,
  eligibleDishCount: z.int(),
  matches: z.array(dishView),
});
export const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({ page: z.int(), limit: z.int(), total: z.int(), items: z.array(item) });
export const restaurantsPage = pageOf(restaurantView);
export const menuPage = pageOf(dishView).extend({
  restaurantId: z.string(),
  available: z.boolean(),
});
export type Search = z.output<typeof searchQuery>;
export type Dish = z.output<typeof dishView>;
export type Restaurant = z.output<typeof restaurantView>;
