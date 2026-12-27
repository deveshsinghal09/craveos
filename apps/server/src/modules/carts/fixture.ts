import type { ModelConfig } from "../agent/intent.js";
import { defaults } from "../policies/commerce.js";
import { randomUUID } from "node:crypto";
import { fixture, verifiedSignup } from "../../test-db.js";
import { seed } from "../catalogue/seed.js";
import { loadDataset } from "../catalogue/dataset.js";
import type { FastifyInstance } from "fastify";
export async function shopper(model: ModelConfig = {}) {
  let time = new Date("2026-01-01T12:00:00+05:30");
  const settings = { ...defaults, now: () => time, simulationRate: 60 };
  const { pool, app, headers } = await fixture(settings, model);
  await seed(pool, await loadDataset());
  const emails: string[] = [];
  async function signup() {
    const email = randomUUID() + "@example.org";
    emails.push(email);
    const res = await app.inject({
      url: "/api/auth/signup",
      method: "POST",
      headers: { ...headers, cookie: await verifiedSignup(pool, email) },
      payload: {
        email,
        password: randomUUID(),
        displayName: "Test",
        city: "Bengaluru",
        diet: "veg",
      },
    });
    if (res.statusCode !== 201) throw Error("Fixture signup failed");
    const cookie = res.cookies[0]!;
    return { ...headers, cookie: cookie.name + "=" + cookie.value };
  }
  const h = await signup();
  function request(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    url: string,
    payload?: object,
    owner = h,
    server: FastifyInstance = app,
  ) {
    return server.inject({ method, url, headers: owner, ...(payload ? { payload } : {}) });
  }
  return {
    app,
    pool,
    signup,
    request,
    h,
    settings,
    setTime: (date: Date) => {
      time = date;
    },
    close: async () => {
      await pool.query("DELETE FROM users WHERE email=ANY($1)", [emails]);
      await app.close();
    },
  };
}
