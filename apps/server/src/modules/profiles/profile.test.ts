import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { fixture, verifiedSignup } from "../../test-db.js";
it.runIf(process.env.TEST_DATABASE_URL)(
  "updates only validated fields and manages an address",
  async () => {
    const { app, pool, headers } = await fixture();
    const email = randomUUID() + "@example.org";
    try {
      const result = await app.inject({
        method: "POST",
        url: "/api/auth/signup",
        headers: { ...headers, cookie: await verifiedSignup(pool, email) },
        payload: {
          email,
          password: randomUUID(),
          displayName: "Tester",
          city: "Delhi",
          diet: "veg",
        },
      });
      const h = { ...headers, cookie: result.headers["set-cookie"]!.toString().split(";")[0]! };
      const patch = (payload: object) =>
        app.inject({ method: "PATCH", url: "/api/profile", headers: h, payload });
      expect((await patch({ budget: -1 })).statusCode).toBe(400);
      expect((await patch({ userId: randomUUID() })).statusCode).toBe(400);
      expect(
        (
          await patch({
            diet: "jain",
            city: "Bangalore",
            budget: 500,
            allergens: ["peanuts", "peanut"],
          })
        ).json(),
      ).toEqual({
        displayName: "Tester",
        diet: "jain",
        city: "Bengaluru",
        budget: 500,
        allergens: ["peanut"],
      });
      expect((await app.inject({ headers: h, url: "/api/profile" })).json().budget).toBe(500);
      const payload = {
        label: "Home",
        addressLine: "Test street",
        city: "Delhi",
        lat: 28,
        lng: 77,
      };
      const response = await app.inject({
        method: "POST",
        url: "/api/addresses",
        headers: h,
        payload,
      });
      expect(response.statusCode).toBe(201);
      const url = "/api/addresses/" + response.json().id;
      expect(
        (
          await app.inject({
            method: "PUT",
            url,
            headers: h,
            payload: { ...payload, label: "Office" },
          })
        ).json().label,
      ).toBe("Office");
      expect((await app.inject({ method: "DELETE", url, headers: h })).statusCode).toBe(204);
    } finally {
      await pool.query("DELETE FROM users WHERE email=$1", [email]);
      await app.close();
    }
  },
);
