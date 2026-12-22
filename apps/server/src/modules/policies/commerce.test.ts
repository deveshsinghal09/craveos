import { it, expect } from "vitest";
import { available, distance, travel, defaults, compatible } from "./commerce.js";
it("handles inclusive IST opening, exclusive closing, overnight and disabled restaurants", () => {
  const hours = { enabled: true, opens: "18:00:00", closes: "02:00:00" };
  const at = (time: string) => new Date("2026-01-01T" + time + ":00+05:30");
  for (const [time, open] of Object.entries({
    "17:59": false,
    "18:00": true,
    "01:59": true,
    "02:00": false,
  }))
    expect(available(hours, at(time))).toBe(open);
  expect(available({ ...hours, enabled: false }, at("19:00"))).toBe(false);
  expect(available({ ...hours, opens: "10:00", closes: "23:00" }, at("23:00"))).toBe(false);
});
it("computes great-circle distance and rounds adjusted travel up", () => {
  const a = { lat: 0, lng: 0 };
  expect(distance(a, a)).toBe(0);
  expect(distance(a, { lat: 0, lng: 1 })).toBeCloseTo(111.195, 2);
  expect(travel(2, defaults)).toBe(7);
  expect(travel(2, { ...defaults, speedKmh: 60, roadFactor: 1 })).toBe(2);
});
it("keeps egg, Jain and allergy rules distinct", () => {
  const egg = {
    vegType: "egg" as const,
    jainFriendly: false,
    allergens: ["egg" as const],
    declared: ["egg"],
  };
  expect(compatible(egg, "eggetarian")).toBe(true);
  expect(compatible(egg, "veg")).toBe(false);
  expect(compatible(egg, "nonveg", ["egg"])).toBe(false);
  expect(compatible({ ...egg, vegType: "veg" }, "jain")).toBe(false);
});
