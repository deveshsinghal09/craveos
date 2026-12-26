import { it, expect } from "vitest";
import { weatherClient, period, affinity } from "./weather.js";
import { searchQuery } from "@craveos/contracts";
import { shopper } from "../carts/fixture.js";
import { suggest } from "./context.js";
import { actor } from "../authentication/session.js";
import type { FastifyRequest } from "fastify";
it("deduplicates city weather, rejects stale data and falls back when offline", async () => {
  let count = 0;
  const offline = weatherClient(async () => {
    count++;
    throw Error("offline");
  });
  expect(await Promise.all([offline("Delhi"), offline("Delhi")])).toEqual([null, null]);
  expect(count).toBe(1);
  const rain = { time: Math.floor(Date.now() / 1000), temperature_2m: 23, precipitation: 1 };
  const current = weatherClient(async (url) => {
    expect(String(url)).toContain("latitude=28.62248");
    return Response.json({ current: rain });
  });
  expect(await current("Delhi")).toEqual(rain);
  expect(
    await weatherClient(async () => Response.json({ current: { ...rain, time: 1 } }))("Delhi"),
  ).toBeNull();
  expect(affinity("Vada", "evening", rain)).toBeGreaterThan(affinity("Vada", "evening", null));
  expect(affinity("Lassi", "lunch", { ...rain, temperature_2m: 37 })).toBeGreaterThan(0);
  expect(affinity("Fruit Custard", "lunch", { ...rain, temperature_2m: 34 })).toBeGreaterThan(
    affinity("Fruit Custard", "lunch", null),
  );
  expect(affinity("Pav Bhaji", "lunch", rain)).toBeGreaterThan(0);
  expect(period(new Date("2026-01-01T03:00:00Z"))).toBe("breakfast");
  expect(period(new Date("2026-01-01T18:00:00Z"))).toBe("late night");
  expect(affinity("Idli", "breakfast", null)).toBeGreaterThan(0);
});
it.runIf(process.env.TEST_DATASET && process.env.TEST_DATABASE_URL)(
  "applies diet, allergy, remaining budget and ETA before context ranking",
  async () => {
    const { pool, h, request, settings, close } = await shopper();
    try {
      const user = await actor(
        pool,
        { cookies: { craveos: h.cookie.split("=")[1] } } as unknown as FastifyRequest,
        false,
      );
      await request("PATCH", "/api/profile", { allergens: ["peanut"], budget: 500 });
      const result = await suggest(
        pool,
        user,
        searchQuery.parse({ maxEtaMinutes: 60, availability: "all" }),
        settings,
        async () => null,
      );
      expect(result.context.weather).toBeNull();
      expect(result.items.length).toBeGreaterThan(0);
      for (const d of result.items) {
        expect(d.vegType).toBe("veg");
        expect(d.available).toBe(true);
        expect(d.allergens).not.toContain("peanut");
        expect(d.pricePaise).toBeLessThanOrEqual(50000);
        expect(d.estimatedEtaMinutes).toBeLessThanOrEqual(60);
      }
      expect(
        (
          await suggest(
            pool,
            user,
            searchQuery.parse({ dishIds: ["D0010"] }),
            settings,
            async () => null,
          )
        ).items,
      ).toHaveLength(0);
    } finally {
      await close();
    }
  },
  20000,
);
