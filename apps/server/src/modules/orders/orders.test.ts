import { it, expect } from "vitest";
import { shopper } from "../carts/fixture.js";
import { fixture } from "../../test-db.js";
import { sweepOrders } from "../simulator/lifecycle.js";
const dbTest = it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET);
async function checkout() {
  const s = await shopper();
  const { request } = s;
  const address = {
    label: "Home",
    addressLine: "Test street",
    city: "Bengaluru",
    lat: 13.04221,
    lng: 77.61355,
  };
  const addressId = (await request("POST", "/api/addresses", address)).json().id;
  const add = (dishId: string, quantity = 1) =>
    request("POST", "/api/cart/items", { dishId, quantity });
  const preview = () => request("POST", "/api/orders/preview", { addressId });
  const confirm = (confirmationId: string) =>
    request("POST", "/api/orders", { confirmationId, confirm: true });
  return { ...s, addressId, add, preview, confirm };
}
dbTest(
  "binds previews to stock prices, address, ownership, cart version, budget, hours and expiry",
  async () => {
    const { addressId, request, add, preview, confirm, setTime, signup, pool, close } =
      await checkout();
    try {
      await add("D0001");
      const token = (await preview()).json().confirmationId;
      expect(
        (
          await request(
            "POST",
            "/api/orders",
            { confirmationId: token, confirm: true },
            await signup(),
          )
        ).statusCode,
      ).toBe(404);
      await add("D0005");
      expect((await confirm(token)).json().error.code).toBe("STALE_CART");
      const quote = (await preview()).json();
      expect(quote).toMatchObject({
        origin: { lat: 13.04221, lng: 77.61355 },
        totalPaise: 62900,
        prepMinutes: 30,
        travelMinutes: 0,
        estimatedEtaMinutes: 30,
      });
      await pool.query("UPDATE addresses SET address_line='Changed' WHERE id=$1", [addressId]);
      expect((await confirm(quote.confirmationId)).json().error.code).toBe("PREVIEW_CHANGED");
      await request("PATCH", "/api/profile", { budget: 500 });
      expect((await preview()).json().error.code).toBe("BUDGET_EXCEEDED");
      await request("PATCH", "/api/profile", { budget: null });
      await pool.query("UPDATE cart_items SET unit_paise=1 WHERE cart_id=$1", [
        (await request("GET", "/api/cart")).json().id,
      ]);
      expect((await preview()).json().error.code).toBe("PRICE_CHANGED");
      for (const id of ["D0001", "D0005"])
        await request("PATCH", "/api/cart/items/" + id, { quantity: 1 });
      const expired = (await preview()).json().confirmationId;
      setTime(new Date("2026-01-01T12:05:00+05:30"));
      expect((await confirm(expired)).json().error.code).toBe("CONFIRMATION_EXPIRED");
      setTime(new Date("2026-01-01T22:59:00+05:30"));
      const late = (await preview()).json().confirmationId;
      setTime(new Date("2026-01-01T23:00:00+05:30"));
      expect((await confirm(late)).json().error.code).toBe("RESTAURANT_CLOSED");
      expect((await request("GET", "/api/orders")).json().total).toBe(0);
    } finally {
      await close();
    }
  },
  20000,
);
dbTest(
  "commits exactly once, preserves snapshots and catches up after restart",
  async () => {
    const { add, preview, confirm, request, setTime, settings, h, signup, pool, addressId, close } =
      await checkout();
    try {
      await add("D0001", 2);
      const token = (await preview()).json().confirmationId;
      const [a, b] = await Promise.all([confirm(token), confirm(token)]);
      expect(a.statusCode).toBe(200);
      expect(b.json().id).toBe(a.json().id);
      const path = "/api/orders/" + a.json().id;
      expect(a.json()).toMatchObject({
        totalPaise: 68600,
        status: "PLACED",
        simulationRate: 60,
        simulated: true,
      });
      expect((await request("GET", "/api/cart")).json().items).toEqual([]);
      await request("DELETE", "/api/addresses/" + addressId);
      expect((await request("GET", "/api/orders?limit=1")).json()).toMatchObject({
        total: 1,
        items: [
          {
            snapshot: {
              delivery: { addressLine: "Test street" },
              items: [{ quantity: 2, unitPaise: 34300 }],
            },
          },
        ],
      });
      const other = await signup();
      expect((await request("GET", path + "/events", undefined, other)).statusCode).toBe(404);
      expect((await request("POST", path + "/cancel", undefined, other)).statusCode).toBe(404);
      await expect(
        pool.query(
          "INSERT INTO order_status_events(order_id,status,simulated) VALUES($1,'DELIVERED',true)",
          [a.json().id],
        ),
      ).rejects.toMatchObject({ code: "23514" });
      setTime(new Date("2026-01-01T12:00:02+05:30"));
      expect((await request("POST", path + "/cancel")).json().error.code).toBe(
        "CANCELLATION_CLOSED",
      );
      setTime(new Date("2026-01-01T12:00:10+05:30"));
      const { app: restarted } = await fixture({ ...settings, simulationRate: 1 });
      try {
        const res = await request("GET", path + "/events", undefined, h, restarted);
        expect(res.json().events.map((e: { status: string }) => e.status)).toEqual([
          "PLACED",
          "ACCEPTED",
          "PREPARING",
          "OUT_FOR_DELIVERY",
          "DELIVERED",
        ]);
        expect((await request("GET", path)).json().status).toBe("DELIVERED");
      } finally {
        await restarted.close();
      }
    } finally {
      await close();
    }
  },
  20000,
);
dbTest(
  "requires extra high-value approval and leaves cancellation terminal",
  async () => {
    const { add, preview, confirm, request, setTime, close } = await checkout();
    try {
      await add("D0001", 6);
      const { confirmationId } = (await preview()).json();
      expect((await confirm(confirmationId)).json().error.code).toBe("CONFIRM_HIGH_VALUE");
      const placed = await request("POST", "/api/orders", {
        confirmationId,
        confirm: true,
        confirmHighValue: true,
      });
      const path = "/api/orders/" + placed.json().id;
      setTime(new Date("2026-01-01T12:00:01+05:30"));
      expect((await request("POST", path + "/cancel")).json().status).toBe("CANCELLED");
      setTime(new Date("2026-01-02T12:00:00+05:30"));
      expect((await request("GET", path)).json().status).toBe("CANCELLED");
      expect((await request("POST", path + "/cancel")).statusCode).toBe(409);
    } finally {
      await close();
    }
  },
  20000,
);
dbTest(
  "advances due events without polling and rejects a new profile conflict at checkout",
  async () => {
    const { pool, request, settings, setTime, preview, confirm, add, close } = await checkout();
    try {
      await add("D0001");
      const { confirmationId } = (await preview()).json();
      await request("PATCH", "/api/profile", { diet: "jain" });
      expect((await confirm(confirmationId)).json().error.code).toBe("DIET_OR_ALLERGEN_CONFLICT");
      await request("PATCH", "/api/profile", { diet: "veg" });
      const order = (await confirm((await preview()).json().confirmationId)).json();
      setTime(new Date("2026-01-01T12:00:01+05:30"));
      await Promise.all([sweepOrders(pool, settings), sweepOrders(pool, settings)]);
      const events = await pool.query(
        "SELECT status FROM order_status_events WHERE order_id=$1 ORDER BY id",
        [order.id],
      );
      expect(events.rows).toEqual([{ status: "PLACED" }, { status: "ACCEPTED" }]);
    } finally {
      await close();
    }
  },
  20000,
);
