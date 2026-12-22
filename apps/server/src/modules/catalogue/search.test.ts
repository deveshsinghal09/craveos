import { it, expect } from "vitest";
import { fixture } from "../../test-db.js";
import { seed } from "./seed.js";
import { loadDataset } from "./dataset.js";
it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET)(
  "combines dish filters on one row before paging restaurants",
  async () => {
    const { app, pool } = await fixture();
    try {
      await seed(pool, await loadDataset());
      const filter =
        "?availability=all&city=Bangalore&lat=13.04221&lng=77.61355&maxDistanceKm=0.01&cuisine=South%20Indian&q=Masala%20Dosa&diet=veg&allergens=peanuts&spiceLevel=4&minRating=4&minDishRating=4&maxPricePaise=34300&maxEtaMinutes=10";
      const get = async (s: string) => (await app.inject("/api/restaurants" + s)).json();
      expect(await get(filter)).toMatchObject({
        total: 1,
        items: [{ id: "R001", matches: [{ id: "D0001", estimatedEtaMinutes: 10 }] }],
      });
      const found = await app.inject("/api/dishes" + filter);
      expect(found.json()).toMatchObject({
        total: 1,
        items: [{ id: "D0001", restaurantId: "R001" }],
      });
      expect(await get(filter.replace("34300", "34299"))).toMatchObject({ total: 0 });
      expect(await get(filter.replace("Minutes=10", "Minutes=9"))).toMatchObject({ total: 0 });
      expect(await get("/R001/menu" + filter)).toMatchObject({ items: [{ id: "D0001" }] });
      const sorted = "?availability=all&sort=price&limit=1";
      expect(await get(sorted)).toEqual(await get(sorted));
      expect((await get(sorted)).items[0].id).not.toBe((await get(sorted + "&page=2")).items[0].id);
      expect((await app.inject("/api/restaurants?lat=20")).statusCode).toBe(400);
      expect(
        (await app.inject("/openapi.json")).json().paths["/api/restaurants/{id}/menu"].get,
      ).toBeDefined();
    } finally {
      await app.close();
    }
  },
  15000,
);
