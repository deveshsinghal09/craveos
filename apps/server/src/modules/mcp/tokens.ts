import type { Pool } from "pg";
import { transaction } from "@craveos/database";
import { preferences, rupees } from "@craveos/contracts";
import { secret, digest, failure } from "../authentication/session.js";
import { saveProfile } from "../profiles/service.js";

const evaluation = preferences.extend({ budget: rupees.optional() });
export async function issueEvaluation(pool: Pool, body: unknown) {
  const input = evaluation.parse(body);
  const token = secret();
  await transaction(pool, async (c) => {
    const user = await c.query<{ id: string }>(
      "INSERT INTO users(evaluation) VALUES(true) RETURNING id",
    );
    const id = user.rows[0]!.id;
    await saveProfile(c, id, { ...input, displayName: "Evaluation", budget: input.budget ?? null });
    await c.query(
      "INSERT INTO mcp_tokens(digest,user_id,expires_at) VALUES($1,$2,now()+interval '2 hours')",
      [digest(token), id],
    );
  });
  return { token };
}
export async function authenticateRequest(pool: Pool, authorization?: string) {
  const token = authorization?.match(/^Bearer ([a-z0-9_-]{43})$/i)?.[1];
  if (!token) throw failure(401);
  const hash = digest(token);
  const { rows } = await pool.query<{ user_id: string }>(
    "SELECT user_id FROM mcp_tokens WHERE digest=$1 AND expires_at>now() AND revoked_at IS NULL",
    [hash],
  );
  if (!rows[0]) throw failure(401);
  return { id: rows[0].user_id, hash };
}
export async function authenticateBearer(pool: Pool, authorization?: string) {
  return (await authenticateRequest(pool, authorization)).id;
}
export async function cleanup(pool: Pool) {
  await transaction(pool, async (c) => {
    await c.query("DELETE FROM sessions WHERE expires_at<=now()");
    await c.query(
      "DELETE FROM users WHERE evaluation AND created_at<now()-interval '2 hours' AND NOT EXISTS(SELECT 1 FROM mcp_tokens WHERE user_id=users.id AND expires_at>now() AND revoked_at IS NULL)",
    );
  });
}
