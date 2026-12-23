import { it, expect } from "vitest";
import { loadDataset } from "../modules/catalogue/dataset.js";

// Deliberately include closed venues and ignore dietary restrictions to establish
// an upper bound on possible matches. Never use this scan to serve suggestions.
it.runIf(process.env.TEST_DATASET)(
  "checks the five outstanding requests against every local catalogue entry",
  async () => {
    const data = await loadDataset();
    for (const id of [5, 15, 20, 29, 34]) {
      const c = data.intents.find((i) => i.id === id)!;
      const venues = data.restaurants.filter((r) => r.city === c.profile.city);
      const local = data.dishes.filter((d) => venues.some((r) => r.id === d.restaurant_id));
      expect(local.length).toBeGreaterThan(0);
      if (id === 5) {
        expect(c.expect.asks_again_above_2000).toBe(true);
        expect(c.profile.budget).toBeLessThan(2000);
        expect(Math.min(...local.map((d) => d.price)) * 10).toBeGreaterThan(c.profile.budget!);
      }
      if (/biryani/i.test(c.text))
        expect(local.filter((d) => /biryani/i.test(d.name))).toHaveLength(0);
      if (/dessert/i.test(c.text)) {
        const affordable = local.filter((d) => d.price <= c.expect.max_total!);
        expect(venues.filter((r) => /dessert/i.test(r.cuisine))).toHaveLength(0);
        for (const dish of affordable)
          expect(dish.name).toMatch(
            /^(Bhel Puri|Chicken Kathi Roll|Dabeli|Pani Puri|Pav Bhaji|Vada Pav)( |$)/,
          );
      }
    }
  },
);
