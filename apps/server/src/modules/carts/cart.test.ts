import { expect, it } from "vitest";
import { shopper } from "./fixture.js";
it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET)(
  "serializes cart writes and rolls back unconfirmed switches and unsafe replacements",
  async () => {
    const { app, request, signup, close, setTime } = await shopper();
    try {
      const path = "/api/cart/items";
      const add = (dishId: string, opts = {}) => request("POST", path, { dishId, ...opts });
      const view = async () => (await request("GET", "/api/cart")).json();
      expect((await view()).version).toBe(0);
      const menu = "/api/restaurants/R001/menu?diet=nonveg&q=Chettinad%20Chicken";
      expect((await request("GET", menu)).json().total).toBe(0);
      expect((await app.inject(menu)).json().total).toBeGreaterThan(0);
      const writes = await Promise.all([add("D0001"), add("D0001")]);
      expect(writes.map((r) => r.statusCode)).toEqual([200, 200]);
      expect(await view()).toMatchObject({
        version: 2,
        totalPaise: 68600,
        items: [{ quantity: 2 }],
      });
      expect((await request("PATCH", path + "/D0001", { dishId: "D0002" })).json().error.code).toBe(
        "DIET_OR_ALLERGEN_CONFLICT",
      );
      expect(
        (await request("PATCH", path + "/D0001", { dishId: "D0005", quantity: 3 })).json(),
      ).toMatchObject({ version: 3, totalPaise: 85800 });
      expect((await add("D0151")).json().error.code).toBe("CONFIRM_CART_REPLACEMENT");
      expect(
        (await add("D0151", { replaceCart: true, expectedVersion: 2 })).json().error.code,
      ).toBe("STALE_CART");
      expect((await view()).totalPaise).toBe(85800);
      expect((await add("D0151", { replaceCart: true, expectedVersion: 3 })).json()).toMatchObject({
        version: 4,
        restaurantId: "R007",
      });
      expect((await request("DELETE", path + "/D0151", undefined, await signup())).statusCode).toBe(
        404,
      );
      setTime(new Date("2026-01-01T23:00:00+05:30"));
      expect((await add("D0151")).json().error.code).toBe("RESTAURANT_CLOSED");
      expect((await request("DELETE", path + "/D0151")).json()).toMatchObject({
        version: 5,
        totalPaise: 0,
        items: [],
      });
    } finally {
      await close();
    }
  },
  20000,
);
