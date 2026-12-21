import { it, expect } from "vitest";
import { readConfig } from "../../packages/config/src";
it("reports field names without credential values", () => {
  expect(() => readConfig({ DATABASE_URL: "private-value" })).toThrow(
    /^Invalid environment keys: DATABASE_URL$/,
  );
});
