import { it, expect } from "vitest";
import { shopper } from "../carts/fixture.js";
it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET)(
  "checks member restrictions at mutation and owner checkout, then revalidates reorders",
  async () => {
    const { request, signup, close } = await shopper();
    try {
      const member = await signup();
      const addressId = (
        await request("POST", "/api/addresses", {
          label: "Home",
          addressLine: "Test",
          city: "Bengaluru",
          lat: 13,
          lng: 77,
        })
      ).json().id;
      const { id, invite } = (
        await request("POST", "/api/groups", { restaurantId: "R001", budgetPaise: 50000 })
      ).json();
      const path = "/api/groups/" + id;
      const add = (quantity: number) =>
        request("POST", path + "/items", { dishId: "D0001", quantity }, member);
      expect((await add(1)).statusCode).toBe(404);
      expect((await request("POST", path + "/join", { invite }, member)).statusCode).toBe(200);
      expect((await add(2)).statusCode).toBe(409);
      expect((await add(1)).json()).toMatchObject({ totalPaise: 34300 });
      expect((await request("POST", path + "/preview", { addressId }, member)).statusCode).toBe(
        404,
      );
      const quote = async () =>
        (await request("POST", path + "/preview", { addressId })).json().confirmationId;
      const place = (confirmationId: string) =>
        request("POST", "/api/orders", { confirm: true, confirmationId });
      const first = await quote();
      await request("PATCH", "/api/profile", { diet: "jain" }, member);
      expect((await place(first)).statusCode).toBe(409);
      await request("PATCH", "/api/profile", { diet: "veg" }, member);
      expect((await place(first)).statusCode).toBe(409);
      const token = await quote();
      const order = (await place(token)).json();
      expect(order.totalPaise).toBe(34300);
      expect((await place(token)).json().id).toBe(order.id);
      expect((await add(1)).statusCode).toBe(404);
      const repeat = "/api/orders/" + order.id + "/reorder";
      expect((await request("POST", repeat, {}, member)).statusCode).toBe(404);
      await request("PATCH", "/api/profile", { diet: "jain" });
      expect((await request("POST", repeat, {})).statusCode).toBe(409);
      await request("PATCH", "/api/profile", { diet: "veg" });
      expect((await request("POST", repeat, {})).json().totalPaise).toBe(34300);
      expect((await request("POST", repeat, {})).statusCode).toBe(409);
    } finally {
      await close();
    }
  },
  30000,
);
