import { describe, it, expect } from "vitest";
import { readConfig } from "../../packages/config/src";
describe("server configuration", () => {
  it("accepts local and verified remote PostgreSQL", () => {
    for (const DATABASE_URL of [
      "postgres://localhost/db",
      "postgresql://example.neon.tech/db?sslmode=verify-full",
    ])
      expect(readConfig({ DATABASE_URL }).PORT).toBe(4000);
  });
  it.each([
    {},
    { DATABASE_URL: "https://example.org/db" },
    { DATABASE_URL: "postgres://example.org/db?sslmode=disable" },
    { DATABASE_URL: "postgres://localhost/db", PORT: "70000" },
  ])("rejects invalid settings", (input) => {
    expect(() => readConfig(input)).toThrow("Invalid environment keys");
  });
});
