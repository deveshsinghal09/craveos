import { randomBytes, createHash } from "node:crypto";
import type { FastifyRequest } from "fastify";
import type { Pool } from "pg";
export const secret = () => randomBytes(32).toString("base64url");
export const digest = (token: string) => createHash("sha256").update(token).digest();
export function failure(statusCode: number) {
  return Object.assign(Error("Request rejected"), { statusCode });
}
export const cookieName = (secure: boolean) => (secure ? "__Host-craveos" : "craveos");
export const principals = new WeakMap<FastifyRequest, string>();
export async function actor(pool: Pool, req: FastifyRequest, secure: boolean): Promise<string> {
  const token = req.cookies[cookieName(secure)];
  if (!token) throw failure(401);
  const result = await pool.query<{ user_id: string }>(
    "SELECT user_id FROM sessions WHERE digest=$1 AND expires_at>now()",
    [digest(token)],
  );
  const row = result.rows[0];
  if (!row) throw failure(401);
  principals.set(req, row.user_id);
  return row.user_id;
}
