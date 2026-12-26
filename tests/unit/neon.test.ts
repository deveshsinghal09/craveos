import { expect, it } from "vitest";
import { connectDatabase, useNeonSocket } from "../../packages/database/src/index.js";
it("selects Neon WebSockets only for verified Neon hosts", async () => {
  const uri = "postgresql://test.example.neon.tech/db?sslmode=verify-full";
  expect(useNeonSocket(uri)).toBe(true);
  expect(useNeonSocket(uri.replace("verify-full", "disable"))).toBe(false);
  expect(useNeonSocket(uri.replace(".tech", ".tech.invalid"))).toBe(false);
  const a = connectDatabase(uri, () => undefined),
    b = connectDatabase("postgresql://localhost/test", () => undefined);
  expect(a.pool.constructor).not.toBe(b.pool.constructor);
  await Promise.all([a.close(), b.close()]);
});
