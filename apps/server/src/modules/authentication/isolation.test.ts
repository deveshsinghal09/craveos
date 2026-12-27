import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { fixture, verifiedSignup } from "../../test-db.js";
import { digest } from "./session.js";
import { authenticateBearer } from "../mcp/tokens.js";
import { readProfile } from "../profiles/service.js";
import { diet } from "@craveos/contracts";

const dbTest = it.runIf(process.env.TEST_DATABASE_URL);
dbTest(
  "isolates concurrent anonymous evaluations across all diets and identical requests",
  async () => {
    const { pool, app } = await fixture();
    const diets = [...diet.options, "veg"];
    const tokens: string[] = [];
    try {
      const profiles = await Promise.all(
        diets.map(async (diet, index) => {
          const res = await app.inject({
            method: "POST",
            url: "/api/eval/token",
            payload: { city: "Bangalore", diet, allergens: ["peanuts"], budget: 500 },
          });
          expect(res.statusCode).toBe(200);
          expect(Object.keys(res.json())).toEqual(["token"]);
          const token = res.json().token as string;
          tokens[index] = token;
          const id = await authenticateBearer(pool, "Bearer " + token);
          const profile = await readProfile(pool, id);
          expect(profile.diet).toBe(diet);
          expect(
            (await pool.query("SELECT budget_paise FROM preferences WHERE user_id=$1", [id]))
              .rows[0].budget_paise,
          ).toBe(50000);
          expect(
            (
              await app.inject({
                url: "/api/profile",
                headers: { cookie: "__Host-craveos=" + token },
              })
            ).statusCode,
          ).toBe(401);
          return id;
        }),
      );
      expect(new Set(profiles).size).toBe(diets.length);
      await pool.query("UPDATE mcp_tokens SET revoked_at=now() WHERE user_id=$1", [profiles[0]]);
      await expect(authenticateBearer(pool, "Bearer " + tokens[0])).rejects.toMatchObject({
        statusCode: 401,
      });
      expect((await app.inject({ url: "/mcp", method: "POST", payload: {} })).statusCode).toBe(401);
    } finally {
      for (const token of tokens.filter(Boolean))
        await pool.query(
          "DELETE FROM users WHERE id IN (SELECT user_id FROM mcp_tokens WHERE digest=$1)",
          [digest(token)],
        );
      await app.close();
    }
  },
);
dbTest(
  "denies foreign address writes, cart, order and conversation reads, and expired sessions",
  async () => {
    const { app, pool, headers } = await fixture();
    const emails = [randomUUID() + "@example.org", randomUUID() + "@example.org"];
    const restaurant = "fixture-" + randomUUID();
    async function signup(email: string) {
      const res = await app.inject({
        url: "/api/auth/signup",
        method: "POST",
        headers: { ...headers, cookie: await verifiedSignup(pool, email) },
        payload: {
          email,
          password: randomUUID(),
          displayName: "Test",
          city: "Mumbai",
          diet: "veg",
        },
      });
      const id = (await pool.query("SELECT id FROM users WHERE email=$1", [email])).rows[0].id;
      return { id, h: { ...headers, cookie: "__Host-craveos=" + res.cookies[0]!.value } };
    }
    try {
      const a = await signup(emails[0]!),
        b = await signup(emails[1]!);
      const payload = { label: "Home", addressLine: "Private", city: "Mumbai", lat: 19, lng: 72 };
      const address = await app.inject({
        url: "/api/addresses",
        method: "POST",
        headers: a.h,
        payload,
      });
      const url = "/api/addresses/" + address.json().id;
      expect((await app.inject({ url, method: "DELETE", headers: b.h })).statusCode).toBe(404);
      expect((await app.inject({ url, method: "PUT", headers: b.h, payload })).statusCode).toBe(
        404,
      );
      expect((await app.inject({ url: "/api/addresses", headers: b.h })).json()).toEqual([]);
      await pool.query(
        "INSERT INTO restaurants VALUES($1,'fixture','Mumbai','test','fixture',19,72,4,'18:00','02:00',true,1)",
        [restaurant],
      );
      const cart = (
        await pool.query("INSERT INTO carts(user_id,restaurant_id) VALUES($1,$2) RETURNING id", [
          a.id,
          restaurant,
        ])
      ).rows[0].id;
      const confirmation =
        "INSERT INTO order_confirmations(user_id,cart_id,cart_version,total_paise,expires_at,confirmed_at) VALUES($1,$2,1,100,now()+interval '1 minute',now()) RETURNING id";
      await expect(pool.query(confirmation, [b.id, cart])).rejects.toMatchObject({ code: "23503" });
      const approval = (await pool.query(confirmation, [a.id, cart])).rows[0].id;
      const order = (
        await pool.query(
          "INSERT INTO orders(user_id,restaurant_id,confirmation_id,delivery_address,total_paise) VALUES($1,$2,$3,'Test',100) RETURNING id",
          [a.id, restaurant, approval],
        )
      ).rows[0].id;
      const conversation = (
        await pool.query("INSERT INTO conversation_sessions(user_id) VALUES($1) RETURNING id", [
          a.id,
        ])
      ).rows[0].id;
      for (const [name, id] of Object.entries({
        carts: cart,
        orders: order,
        conversations: conversation,
      })) {
        const url = "/api/" + name + "/" + id + "?userId=" + a.id;
        expect((await app.inject({ url, headers: b.h })).statusCode).toBe(404);
        expect((await app.inject({ url, headers: a.h })).statusCode).toBe(200);
      }
      await pool.query("UPDATE sessions SET expires_at=now() WHERE user_id=$1", [a.id]);
      expect((await app.inject({ url: "/api/profile", headers: a.h })).statusCode).toBe(401);
    } finally {
      await pool.query("DELETE FROM users WHERE email=ANY($1)", [emails]);
      await pool.query("DELETE FROM restaurants WHERE id=$1", [restaurant]);
      await app.close();
    }
  },
);
