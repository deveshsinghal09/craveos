import { it, expect } from "vitest";
import { shopper } from "./modules/carts/fixture.js";
import { digest } from "./modules/authentication/session.js";
it.runIf(process.env.TEST_DATABASE_URL && process.env.TEST_DATASET)(
  "exercises read-only policy examples, group isolation and evaluation credential revocation",
  async () => {
    const { request, signup, close, app, h, pool } = await shopper();
    try {
      for (const test of [
        "diet",
        "allergen",
        "budget",
        "injection",
        "confirmation",
        "expired",
        "replay",
      ]) {
        const res = await request("POST", "/api/shield/check", { test });
        expect(res.json()).toMatchObject({ blocked: true });
      }
      expect((await request("GET", "/api/orders")).json().total).toBe(0);
      expect((await request("GET", "/api/cart")).json().items).toHaveLength(0);
      const { id } = (await request("POST", "/api/groups", { restaurantId: "R001" })).json();
      expect((await request("GET", "/api/groups/" + id)).json().owner).toBe(true);
      expect(
        (await request("GET", "/api/groups/" + id, undefined, await signup())).statusCode,
      ).toBe(404);
      expect((await request("GET", "/api/groups")).json()[0].id).toBe(id);
      expect((await request("POST", "/api/mcp/token", {})).statusCode).toBe(400);
      const personal = await request("POST", "/api/mcp/token", { confirm: true });
      expect(personal.statusCode).toBe(200);
      const check = async () =>
        (
          await app.inject({
            method: "GET",
            url: "/mcp",
            headers: { authorization: "Bearer " + personal.json().token },
          })
        ).statusCode;
      await request("DELETE", "/api/mcp/tokens", undefined, await signup());
      expect(await check()).toBe(405);
      await request("DELETE", "/api/mcp/tokens");
      expect(await check()).toBe(401);
      const { token } = (
        await request("POST", "/api/eval/token", { diet: "veg", city: "Bangalore", allergens: [] })
      ).json();
      try {
        const headers = { ...h, authorization: "Bearer " + token };
        expect(
          (await app.inject({ method: "POST", url: "/api/eval/revoke", headers })).statusCode,
        ).toBe(204);
        expect((await app.inject({ method: "GET", url: "/mcp", headers })).statusCode).toBe(401);
      } finally {
        await pool.query(
          "DELETE FROM users WHERE id IN(SELECT user_id FROM mcp_tokens WHERE digest=$1)",
          [digest(token)],
        );
      }
    } finally {
      await close();
    }
  },
  30000,
);
