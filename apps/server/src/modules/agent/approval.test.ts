import { it, expect } from "vitest";
import { shopper } from "../carts/fixture.js";
it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET)(
  "isolates trusted approvals and invalidates even reverted profile and price edits",
  async () => {
    const { request, pool, close } = await shopper();
    try {
      const addressId = (
        await request("POST", "/api/addresses", {
          label: "Home",
          addressLine: "Test",
          city: "Bengaluru",
          lat: 13,
          lng: 77,
        })
      ).json().id;
      await request("POST", "/api/cart/items", { dishId: "D0001" });
      const preview = async () => {
        const { confirmationId, approvalKey } = (
          await request("POST", "/api/genie/preview", { addressId })
        ).json();
        return { confirmationId, approvalKey, confirm: true };
      };
      const approve = (p: object) => request("POST", "/api/genie/approve", p);
      const first = await preview();
      expect(
        (
          await request("POST", "/api/orders", {
            confirmationId: first.confirmationId,
            confirm: true,
          })
        ).statusCode,
      ).toBe(404);
      expect((await approve({ ...first, approvalKey: "x".repeat(43) })).statusCode).toBe(404);
      expect((await approve({ ...first, confirm: false })).statusCode).toBe(400);
      await request("PATCH", "/api/profile", { budget: 650 });
      await request("PATCH", "/api/profile", { budget: null });
      expect((await approve(first)).json().error.code).toBe("PREVIEW_CHANGED");
      const second = await preview();
      await pool.query("UPDATE dishes SET price_paise=34301 WHERE id='D0001'");
      expect((await approve(second)).json().error.code).toBe("PRICE_CHANGED");
      await pool.query("UPDATE dishes SET price_paise=34300 WHERE id='D0001'");
      expect((await approve(second)).json().error.code).toBe("PREVIEW_CHANGED");
      const last = await preview();
      const [a, b] = await Promise.all([approve(last), approve(last)]);
      expect(a.statusCode).toBe(200);
      expect(a.json().id).toBe(b.json().id);
    } finally {
      await pool.query("UPDATE dishes SET price_paise=34300 WHERE id='D0001'");
      await close();
    }
  },
  20000,
);
