import { it, expect } from "vitest";
import { connectDatabase, migrate } from "@craveos/database";
import { dataset, loadDataset } from "./dataset.js";
import { seed } from "./seed.js";
it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET)(
  "validates and reimports the pinned ZIP without duplicate rows",
  async () => {
    const data = await loadDataset();
    const invalid = structuredClone(data);
    invalid.dishes[0]!.restaurant_id = "R000";
    expect(dataset.safeParse(invalid).success).toBe(false);
    const db = connectDatabase(process.env.TEST_DATABASE_URL!, () => {});
    try {
      await migrate(db.pool);
      const snapshot = async () => {
        await seed(db.pool, data);
        return (
          await db.pool.query(
            `select (select count(*)::int from restaurants where id=ANY($1)) as restaurants,count(*)::int as dishes,sum(price_paise)::int as total,(select count(*)::int from dish_allergens) as links from dishes`,
            [data.restaurants.map((r) => r.id)],
          )
        ).rows[0];
      };
      const first = await snapshot();
      expect(first).toEqual({
        restaurants: 120,
        dishes: 3000,
        total: data.dishes.reduce((s, d) => s + d.price * 100, 0),
        links: data.dishes.flatMap((d) => d.allergens).length,
      });
      expect(await snapshot()).toEqual(first);
    } finally {
      await db.close();
    }
  },
  20000,
);
