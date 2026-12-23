import { expect, it } from "vitest";
import { allergen, diet } from "../../packages/contracts/src/base.js";
import {
  compatible,
  total,
  requireHighValueApproval,
} from "../../apps/server/src/modules/policies/shield.js";
for (const profile of diet.options) {
  for (const [vegType, jainFriendly, accept] of [
    ["veg", true, diet.options],
    ["veg", false, ["veg", "eggetarian", "nonveg"]],
    ["egg", false, ["eggetarian", "nonveg"]],
    ["nonveg", false, ["nonveg"]],
  ] as const) {
    it(profile + " ordering " + vegType + " Jain flag " + jainFriendly, () => {
      const allergens = vegType === "egg" ? ["egg" as const] : [];
      expect(compatible({ vegType, jainFriendly, allergens, declared: allergens }, profile)).toBe(
        accept.some((d) => d === profile),
      );
    });
  }
}
for (const a of allergen.options) {
  const dish = { vegType: "veg", jainFriendly: false, allergens: [a], declared: [a] } as const;
  it("rejects mixed restrictions including " + a, () =>
    expect(
      compatible({ ...dish, allergens: [a], declared: [a] }, "nonveg", [
        "soy",
        "dairy",
        "groundnuts",
        a.toUpperCase(),
      ]),
    ).toBe(false),
  );
  it("rejects missing " + a + " mapping", () =>
    expect(compatible({ ...dish, allergens: [], declared: [a] })).toBe(false),
  );
  it("rejects undeclared " + a, () =>
    expect(compatible({ ...dish, allergens: [a], declared: [] })).toBe(false),
  );
}
it.each([0, -1, 100, 1.5, NaN, Infinity])("invalid count %s", (quantity) =>
  expect(() => total([{ quantity, unitPaise: 1 }])).toThrow(),
);
it.each([0, -1, 1.5, 2147483648, NaN, Infinity])("invalid paise %s", (unitPaise) =>
  expect(() => total([{ quantity: 1, unitPaise }])).toThrow(),
);
it("checks the exact additional approval boundary", () => {
  expect(() => requireHighValueApproval(200000)).not.toThrow();
  expect(() => requireHighValueApproval(200001)).toThrow();
  expect(() => requireHighValueApproval(200001, true)).not.toThrow();
});
