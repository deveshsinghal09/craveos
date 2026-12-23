import { describe, expect, it } from "vitest";
import { frameAt } from "../../apps/web/app/film";

describe("Ember film timeline", () => {
  it("uses the clock only during the intro", () => {
    expect(frameAt(0, 23)).toEqual(["a", 23]);
    expect(frameAt(0.3, 23)).toEqual(["b", 50]);
  });
  it("holds the exploded stack through the label reveal", () => {
    for (const s of [0.4, 0.47, 0.549]) expect(frameAt(s, 105)).toEqual(["b", 105]);
    expect(frameAt(0.55, 105)).toEqual(["c", 0]);
  });
  it("preserves the cheese frame through landing and reverse scroll", () => {
    for (const s of [0.75, 0.85, 1, 0.8]) expect(frameAt(s, 105)).toEqual(["c", 82]);
    expect(frameAt(0.65, 105)[1]).toBeCloseTo(41);
  });
});
