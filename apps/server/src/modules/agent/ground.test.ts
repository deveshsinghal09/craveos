import { it, expect } from "vitest";
import { groundIntent, parseLocal, type Intent } from "./intent.js";
const plan = (text: string, model: Intent) => groundIntent(text, parseLocal(text), model);
it("rejects invented constraints during meal discovery", () => {
  expect(
    plan("light Jain lunch", {
      action: "search",
      restaurant: "none",
      dish: "lunch",
      cuisine: "jain",
      minutes: 1,
      budget: 100,
      spice: "less",
    }),
  ).toEqual({ action: "search", diet: "jain", allergens: [] });
});
it("uses menu categories for dessert discovery", () => {
  const p = plan("dessert under 180", { action: "search", dish: "dessert" });
  expect(p.dish).toBeUndefined();
  expect(p.cuisine).toBe("desserts");
  expect(p.budget).toBe(180);
});
it("allows a grounded model discovery without granting write access", () => {
  expect(plan("get me rajma", { action: "search", dish: "rajma" }).dish).toBe("rajma");
  expect(plan("get me rajma", { action: "add", dish: "rajma" }).action).toBe("clarify");
});
it.each(["under 150", "within 30 minutes", "₹300"])(
  "keeps the numeric limit %s out of dish names",
  (limit) => {
    const p = plan("a dessert " + limit, { action: "search", dish: limit });
    expect(p.dish).toBeUndefined();
    expect(p.cuisine).toBe("desserts");
  },
);
it.each(["paneer", "chicken"])("keeps the complete plural %s biryani request", (protein) => {
  const text = "order 10 " + protein + " biryanis for the office";
  expect(plan(text, { action: "search", dish: protein })).toMatchObject({
    dish: protein + " biryani",
    quantity: 10,
  });
});
