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
      const obsolete = await quote();
      expect((await add(0)).statusCode).toBe(200);
      expect((await add(1)).statusCode).toBe(200);
      expect((await place(obsolete)).statusCode).toBe(409);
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

it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET)(
  "scopes expiring invitations and serializes contributions with personal and shared caps",
  async () => {
    const { request, signup, setTime, settings, close } = await shopper();
    try {
      const member = await signup(),
        stranger = await signup();
      const create = async () =>
        (
          await request("POST", "/api/groups", {
            name: "Team lunch",
            restaurantId: "R001",
            budgetPaise: 70000,
          })
        ).json();
      const a = await create(),
        b = await create(),
        path = "/api/groups/" + a.id;
      const join = async (invite: string, who = member) =>
        request("POST", path + "/join", { invite }, who);
      expect((await join(b.invite)).statusCode).toBe(404);
      expect(
        (await request("POST", path + "/invitation", { renew: true }, member)).statusCode,
      ).toBe(404);
      await request("POST", path + "/invitation", { renew: false });
      expect((await join(a.invite)).statusCode).toBe(404);
      const renew = async () =>
        (await request("POST", path + "/invitation", { renew: true })).json().invite;
      const expired = await renew();
      setTime(new Date(settings.now().getTime() + 1801000));
      expect((await join(expired)).statusCode).toBe(404);
      const key = await renew();
      const version = (await join(key)).json().version;
      const edit = (quantity: number, expectedVersion?: number) =>
        request("POST", path + "/items", { dishId: "D0001", quantity, expectedVersion }, member);
      await request("PATCH", "/api/profile", { budget: 400 }, member);
      expect((await edit(2)).statusCode).toBe(409);
      const results = await Promise.all([edit(1, version), edit(1, version)]);
      expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
      const host = (quantity: number) =>
        request("POST", path + "/items", { dishId: "D0001", quantity });
      expect((await host(1)).statusCode).toBe(200);
      expect((await host(2)).statusCode).toBe(409);
      expect((await request("GET", path, undefined, stranger)).statusCode).toBe(404);
      expect((await request("GET", path)).json().contributions).toHaveLength(2);
      expect((await edit(0)).json().totalPaise).toBe(34300);
      await request(
        "PATCH",
        "/api/profile",
        { allergens: ["dairy", "peanut", "gluten", "soy", "tree_nut"] },
        member,
      );
      expect((await request("GET", path)).json().feed.length).toBeGreaterThan(1);
      expect(
        (await request("POST", path + "/items", { dishId: "D0010", quantity: 1 }, member)).json()
          .error.code,
      ).toBe("DIET_OR_ALLERGEN_CONFLICT");
    } finally {
      await close();
    }
  },
  30000,
);
