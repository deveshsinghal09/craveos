import { randomUUID } from "node:crypto";
import { it, expect } from "vitest";
import { fixture, verifiedSignup } from "../../test-db.js";
it.runIf(process.env.TEST_DATABASE_URL)(
  "protects credentials, rotates sessions and revokes logout",
  async () => {
    const { app, pool, headers } = await fixture();
    const credentials = { email: randomUUID() + "@example.org", password: randomUUID() };
    const signup = { ...credentials, city: "Pune", diet: "veg", displayName: "Test" };
    try {
      const url = "/api/auth/signup";
      expect((await app.inject({ method: "POST", url, payload: signup })).statusCode).toBe(403);
      const result = await app.inject({
        method: "POST",
        url,
        headers: { ...headers, cookie: await verifiedSignup(pool, credentials.email) },
        payload: signup,
      });
      expect(result.statusCode).toBe(201);
      const cookie = result.cookies[0]!;
      expect(cookie).toMatchObject({ secure: true, httpOnly: true, sameSite: "Strict" });
      const login = (password: string) =>
        app.inject({
          method: "POST",
          url: "/api/auth/login",
          headers: { ...headers, cookie: cookie.name + "=" + cookie.value },
          payload: { ...credentials, password },
        });
      expect((await login("incorrect-password")).statusCode).toBe(401);
      const logged = await login(credentials.password);
      expect(logged.statusCode).toBe(200);
      const next = logged.cookies[0]!;
      expect(next.value).not.toBe(cookie.value);
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/auth/logout",
            headers: { ...headers, cookie: next.name + "=" + next.value },
          })
        ).statusCode,
      ).toBe(204);
      expect(
        (
          await pool.query("SELECT 1 FROM sessions JOIN users ON user_id=id WHERE email=$1", [
            credentials.email,
          ])
        ).rowCount,
      ).toBe(0);
    } finally {
      await pool.query("DELETE FROM users WHERE email=$1", [credentials.email]);
      await app.close();
    }
  },
);
it.runIf(process.env.TEST_DATABASE_URL)(
  "limits login attempts even on malformed input",
  async () => {
    const { app, headers } = await fixture();
    try {
      const send = () =>
        app.inject({ method: "POST", url: "/api/auth/login", headers, payload: {} });
      for (let i = 0; i < 15; i++) expect((await send()).statusCode).toBe(400);
      expect((await send()).statusCode).toBe(429);
    } finally {
      await app.close();
    }
  },
);
