import { it, expect, vi } from "vitest";
import { createApp } from "../../apps/server/src/app";
import { connectDatabase } from "../../packages/database/src";

it("keeps liveness independent of database outages and releases resources", async () => {
  const probe = vi.fn(async () => {
    throw Error("private connection string");
  });
  const close = vi.fn(async () => {});
  const app = createApp({ probe, close }, "silent");
  try {
    const health = await app.inject("/health");
    expect(health.statusCode).toBe(200);
    expect(health.json()).toEqual({ status: "ok" });
    expect(probe).not.toHaveBeenCalled();
    const ready = await app.inject("/ready");
    expect(ready.statusCode).toBe(503);
    expect(ready.json()).toEqual({ status: "unavailable" });
    expect(ready.headers["cache-control"]).toBe("no-store");
  } finally {
    await app.close();
  }
  expect(close).toHaveBeenCalledOnce();
});
it.runIf(process.env.TEST_DATABASE_URL)("probes a real PostgreSQL connection", async () => {
  const db = connectDatabase(process.env.TEST_DATABASE_URL!, () => {});
  const app = createApp(db, "silent");
  try {
    const ready = await app.inject("/ready");
    expect(ready.statusCode).toBe(200);
    expect(ready.json()).toEqual({ status: "ready" });
  } finally {
    await app.close();
  }
});
