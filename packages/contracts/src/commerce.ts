import { z } from "zod";
import { city, cityInput, diet, allergen, preferences } from "./base";
export const paging = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
const cap = z.int().positive().max(2147483647);
const money = z.int().nonnegative().max(2147483647);
const price = z.coerce.number().int().nonnegative().max(2147483647);
export const searchQuery = paging
  .extend({
    dishIds: z
      .array(z.string().regex(/^D\d{4}$/))
      .min(1)
      .max(50)
      .optional(),
    venueId: z.string().min(1).max(100).optional(),
    restaurantName: z.string().trim().min(1).max(100).optional(),
    minSpice: z.int().min(0).max(5).optional(),
    maxSpice: z.int().min(0).max(5).optional(),
    q: z.string().trim().min(1).max(100).optional(),
    city: cityInput.optional(),
    cuisine: z.string().trim().min(1).max(60).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    diet: diet.optional(),
    allergens: z
      .union([
        preferences.shape.allergens,
        z
          .string()
          .max(256)
          .transform((v) => v.split(","))
          .pipe(preferences.shape.allergens),
      ])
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
const dishId = z.string().regex(/^D\d{4}$/);
const quantity = z.int().min(1).max(99);
const version = z.int().nonnegative();
export const itemId = z.strictObject({ id: dishId });
export const addItem = z.strictObject({
  budgetPaise: cap.optional(),
  dishId,
  quantity: quantity.default(1),
  expectedVersion: version.optional(),
  replaceCart: z.boolean().default(false),
});
export const changeItem = z
  .strictObject({
    quantity: quantity.optional(),
    dishId: dishId.optional(),
    expectedVersion: version.optional(),
  })
  .refine((v) => v.quantity !== undefined || v.dishId !== undefined);
export const removeItem = z.strictObject({
  expectedVersion: z.coerce.number().int().nonnegative().optional(),
});
export const line = z.object({
  dishId,
  name: z.string(),
  quantity,
  unitPaise: money,
  totalPaise: money,
});
export const budgetChange = z.strictObject({
  expectedVersion: version,
  budgetPaise: cap.nullable(),
  confirm: z.literal(true),
});
export const cartView = z.object({
  remainingBudgetPaise: z.int().nullable(),
  estimatedEtaMinutes: z.int().nullable(),
  budgetPaise: cap.nullable(),
  effectiveBudgetPaise: cap.nullable(),
  blocked: z.string().nullable(),
  id: z.uuid().nullable(),
  version,
  restaurantId: z.string().nullable(),
  items: z.array(line),
  totalPaise: money,
  available: z.boolean(),
  pricesChanged: z.boolean(),
});
export type Cart = z.output<typeof cartView>;
export const orderId = z.strictObject({ id: z.uuid() });
export const previewInput = z.strictObject({
  budgetPaise: cap.optional(),
  addressId: z.uuid().optional(),
  expectedVersion: version.optional(),
});
export const placeInput = z.strictObject({
  confirmationId: z.uuid(),
  confirm: z.literal(true),
  confirmHighValue: z.boolean().optional(),
});
export const delivery = z.object({
  addressId: z.uuid().nullable(),
  addressLine: z.string(),
  city,
  lat: z.number(),
  lng: z.number(),
  source: z.enum(["saved_address", "city_centroid"]),
});
export const quote = z.object({
  origin: z.object({ lat: z.number(), lng: z.number() }).optional(),
  effectiveBudgetPaise: cap.nullable().optional(),
  cartVersion: version,
  restaurantId: z.string(),
  items: z.array(line),
  totalPaise: money,
  delivery,
  prepMinutes: z.int(),
  travelMinutes: z.int(),
  estimatedEtaMinutes: z.int(),
  requiresHighValueConfirmation: z.boolean(),
});
export const previewView = quote.extend({ confirmationId: z.uuid(), expiresAt: z.iso.datetime() });
export const status = z.enum([
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);
export const eventView = z.object({ status, occurredAt: z.iso.datetime(), simulated: z.boolean() });
export const eventsView = z.object({
  orderId: z.uuid(),
  events: z.array(eventView),
  simulationRate: z.number(),
  simulated: z.literal(true),
});
export const orderView = z.object({
  id: z.uuid(),
  restaurantId: z.string(),
  totalPaise: money,
  createdAt: z.iso.datetime(),
  status,
  simulated: z.literal(true),
  simulationRate: z.number(),
  snapshot: quote.nullable(),
});
export const orderPage = pageOf(orderView);
export type Quote = z.output<typeof quote>;
export type Order = z.output<typeof orderView>;
export type Status = z.output<typeof status>;
export type PreviewInput = z.output<typeof previewInput>;
export type PlaceInput = z.output<typeof placeInput>;
export const foundDish = dishView.extend({
  cuisine: z.string().optional(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  city,
  available: z.boolean(),
  distanceKm: z.number(),
});
export const dishesPage = pageOf(foundDish);
export type FoundDish = z.output<typeof foundDish>;
const approvalKey = z.string().regex(/^[a-zA-Z0-9_-]{43}$/);
export const geniePreview = previewView.extend({ approvalKey });
export const genieApproval = placeInput.extend({ approvalKey });

export const suggestionPage = dishesPage.extend({
  context: z.object({
    city,
    period: z.string(),
    later: z
      .object({
        dish: z.string(),
        restaurant: z.string(),
        opens: z.string().regex(/^\d{2}:\d{2}$/),
      })
      .optional(),
    weather: z
      .object({
        source: z.literal("Open-Meteo"),
        temperatureC: z.number(),
        precipitationMm: z.number(),
        asOf: z.iso.datetime(),
      })
      .nullable(),
  }),
});
