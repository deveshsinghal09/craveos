import { expect, it } from "vitest";
import { compatible, enforce, requireHighValueApproval } from "./shield.js";
import { preferences } from "@craveos/contracts";
const item = {
  vegType: "veg" as const,
  jainFriendly: true,
  allergens: [],
  declared: [],
  pricePaise: 10001,
  unitPaise: 10001,
  quantity: 1,
};
it.each([" peanut ", "Peanuts", "GroundNut", " GROUNDNUTS ", "ground nuts"])(
  "normalizes %s",
  (a) => {
    expect(
      preferences.parse({ diet: "veg", allergens: [a], city: "Mumbai", budget: null }).allergens,
    ).toEqual(["peanut"]);
    expect(
      compatible({ ...item, allergens: ["peanut"], declared: ["peanut"] }, "nonveg", [a]),
    ).toBe(false);
  },
);
it("only accepts verified compatible diets and rejects contradictory fields", () => {
  const egg = {
    ...item,
    vegType: "egg" as const,
    jainFriendly: false,
    allergens: ["egg" as const],
    declared: ["egg"],
  };
  expect(compatible(egg, "eggetarian")).toBe(true);
  expect(compatible(egg, "veg")).toBe(false);
  expect(compatible({ ...egg, vegType: "veg" }, "veg")).toBe(false);
  expect(compatible({ ...egg, vegType: "nonveg" }, "eggetarian")).toBe(false);
  expect(compatible({ ...item, jainFriendly: false }, "jain")).toBe(false);
  expect(compatible(item, "jain")).toBe(true);
  expect(compatible({ ...item, declared: null })).toBe(false);
  expect(compatible({ ...item, declared: ["soy"] })).toBe(false);
  expect(compatible({ ...item, allergens: null } as unknown as typeof item)).toBe(false);
});
it("uses integer paise and the lower of both caps", () => {
  const p = {
    diet: "veg" as const,
    displayName: "Test",
    budget: 200,
    city: "Delhi" as const,
    allergens: [],
  };
  expect(() => enforce([item, item], p, 50000)).toThrow("BUDGET_EXCEEDED");
  expect(() => enforce([item], p, 10000)).toThrow("BUDGET_EXCEEDED");
  expect(() => requireHighValueApproval(200000)).not.toThrow();
  expect(() => requireHighValueApproval(200001)).toThrow("CONFIRM_HIGH_VALUE");
});
