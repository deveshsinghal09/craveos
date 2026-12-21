import type { FastifyInstance } from "fastify";
import type { Pool, PoolClient } from "pg";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { z } from "zod";
import { transaction } from "@craveos/database";
import { cookieName, digest, failure, secret } from "./session.js";
import { city, diet } from "../catalogue/dataset.js";

const credentials = z.strictObject({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(12).max(128),
});
const signup = credentials.extend({ displayName: z.string().trim().min(1).max(80), city, diet });
const limit = { config: { rateLimit: { max: 15, timeWindow: 60000 } } };
export function authRoutes(app: FastifyInstance, pool: Pool, secure: boolean) {
  const name = cookieName(secure);
  const cookie = { path: "/", httpOnly: true, secure, sameSite: "strict" as const };
  async function issue(c: PoolClient, id: string, action: string, old?: string) {
    if (old) await c.query("DELETE FROM sessions WHERE digest=$1", [digest(old)]);
    const token = secret();
    await c.query(
      "INSERT INTO sessions(digest,user_id,expires_at) VALUES($1,$2,now()+interval '12 hours')",
      [digest(token), id],
    );
    await c.query("INSERT INTO audit_events(user_id,action) VALUES($1,$2)", [id, action]);
    return token;
  }
  app.post("/api/auth/signup", limit, async (req, reply) => {
    const input = signup.parse(req.body);
    const hash = await hashPassword(input.password);
    const token = await transaction(pool, async (c) => {
      const row = (
        await c.query<{ id: string }>(
          "INSERT INTO users(email) VALUES($1) ON CONFLICT DO NOTHING RETURNING id",
          [input.email],
        )
      ).rows[0];
      if (!row) throw failure(409);
      await c.query("INSERT INTO accounts VALUES($1,'credential',$2)", [row.id, hash]);
      await c.query("INSERT INTO profiles VALUES($1,$2,$3)", [
        row.id,
        input.displayName,
        input.city,
      ]);
      await c.query("INSERT INTO preferences(user_id,diet) VALUES($1,$2)", [row.id, input.diet]);
      return issue(c, row.id, "signup", req.cookies[name]);
    });
    return reply
      .setCookie(name, token, { ...cookie, maxAge: 43200 })
      .code(201)
      .send({ authenticated: true });
  });
  app.post("/api/auth/login", limit, async (req, reply) => {
    const input = credentials.parse(req.body);
    const row = (
      await pool.query<{ id: string; password_hash: string }>(
        "SELECT id,password_hash FROM users JOIN accounts ON user_id=id WHERE email=$1 AND provider='credential' AND NOT evaluation",
        [input.email],
      )
    ).rows[0];
    if (!row) {
      await hashPassword(input.password);
      throw failure(401);
    }
    if (!(await verifyPassword({ password: input.password, hash: row.password_hash })))
      throw failure(401);
    const token = await transaction(pool, (c) => issue(c, row.id, "login", req.cookies[name]));
    return reply.setCookie(name, token, { ...cookie, maxAge: 43200 }).send({ authenticated: true });
  });
  app.post("/api/auth/logout", async (req, reply) => {
    const token = req.cookies[name];
    if (token) await pool.query("DELETE FROM sessions WHERE digest=$1", [digest(token)]);
    return reply.clearCookie(name, cookie).code(204).send();
  });
}
