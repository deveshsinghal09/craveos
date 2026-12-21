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
it("accepts a Render internal database only on Render and requires a secure production origin", () => {
  const config = {
    DATABASE_URL: "postgres://dpg-example-a/db",
    NODE_ENV: "production",
    RENDER_EXTERNAL_URL: "https://example.onrender.com",
  };
  expect(() => readConfig(config)).toThrow();
  expect(() => readConfig({ ...config, WEB_ORIGIN: config.RENDER_EXTERNAL_URL })).toThrow();
  expect(readConfig({ ...config, RENDER: "true" }).WEB_ORIGIN).toBe(config.RENDER_EXTERNAL_URL);
  expect(() =>
    readConfig({
      ...config,
      RENDER: "true",
      DATABASE_URL: "postgres://dpg-example-a.example.com/db",
    }),
  ).toThrow();
});
