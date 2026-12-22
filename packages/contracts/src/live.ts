import { z } from "zod";
import { eventsView } from "./commerce";
export const liveSnapshot = z.object({ orders: z.array(eventsView), cart: z.string().nullable() });
export type LiveSnapshot = z.infer<typeof liveSnapshot>;
