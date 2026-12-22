import { z } from "zod";
const label = z.string().trim().min(1).max(100);
export const choices = z.strictObject({
  dishId: label.optional(),
  restaurantId: label.optional(),
  cuisine: label.optional(),
  spice: z.int().min(0).max(5).optional(),
  spendPaise: z.int().positive().max(2147483647).optional(),
  addressId: z.uuid().optional(),
});
const count = z.object({ id: z.string(), name: z.string(), count: z.int() });
export const tasteMemory = z.object({
  choices,
  orders: z.int(),
  spendPaise: z.int().nullable(),
  spice: z.number().nullable(),
  dishes: z.array(
    count.extend({
      quantity: z.int(),
      restaurantId: z.string(),
      restaurant: z.string(),
      cuisine: z.string(),
      spice: z.int(),
    }),
  ),
  restaurants: z.array(count),
  cuisines: z.array(count),
  addresses: z.array(count),
  last: z.array(z.string()),
});
export type TasteMemory = z.infer<typeof tasteMemory>;
