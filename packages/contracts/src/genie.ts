import { z } from "zod";
import { diet, allergen } from "./base";
import { cartView, foundDish, previewView } from "./commerce";
export const phase = z.enum([
  "UNDERSTANDING",
  "NEEDS_CLARIFICATION",
  "SEARCHING",
  "CART_EDITING",
  "AWAITING_CONFIRMATION",
  "AWAITING_HIGH_VALUE_APPROVAL",
  "PLACING_ORDER",
  "TRACKING",
  "COMPLETED",
  "FAILED",
]);
export type Phase = z.output<typeof phase>;
export const constraints = z.strictObject({
  diet: diet.optional(),
  allergens: z.array(allergen).default([]),
  budgetPaise: z.int().positive().max(2147483647).optional(),
  minSpice: z.int().min(0).max(5).optional(),
  maxSpice: z.int().min(0).max(5).optional(),
  maxEtaMinutes: z.int().positive().max(1440).optional(),
  cuisine: z.string().max(60).optional(),
  restaurantName: z.string().max(100).optional(),
});
export type Constraints = z.output<typeof constraints>;
export const conversation = z.strictObject({
  phase: phase.default("UNDERSTANDING"),
  limits: constraints.prefault({}),
  cart: cartView.optional(),
  choice: foundDish.optional(),
  quantity: z.int().min(1).max(99).default(1),
  focus: z.string().optional(),
  pending: previewView.optional(),
  addressId: z.uuid().optional(),
  latest: z.uuid().optional(),
  taste: z.string().max(100).optional(),
});
export type Conversation = z.output<typeof conversation>;
export const message = z.strictObject({
  voice: z.boolean().optional(),
  text: z.string().trim().min(1).max(1000),
  revision: z.int().nonnegative(),
  addressId: z.uuid().optional(),
  previewId: z.uuid().optional(),
});
export type Message = z.output<typeof message>;
export const transcript = z.object({
  revision: z.int(),
  state: conversation,
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })),
});
export const activityEvent = z.object({
  type: z.literal("activity"),
  call: z.int().nonnegative(),
  name: z.string(),
  status: z.enum([
    "tool_started",
    "tool_completed",
    "tool_failed",
    "policy_rejected",
    "cart_updated",
    "confirmation_required",
    "order_placed",
  ]),
  args: z.record(z.string(), z.number()),
  durationMs: z.int().nonnegative(),
  summary: z.string(),
});
export type ActivityEvent = z.infer<typeof activityEvent>;
export const streamEvent = z.discriminatedUnion("type", [
  activityEvent,
  z.object({ type: z.literal("tool"), name: z.string() }),
  z.object({ type: z.literal("phase"), phase }),
  z.object({ type: z.literal("text"), delta: z.string() }),
  z.object({ type: z.literal("error"), code: z.string() }),
  z.object({ type: z.literal("mode"), mode: z.enum(["model", "rules", "fallback", "command"]) }),
  z.object({ type: z.literal("done"), revision: z.int(), state: conversation }),
]);
export type StreamEvent = z.output<typeof streamEvent>;
