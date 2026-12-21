import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import type { Pool, PoolClient } from "pg";
export async function transaction<T>(pool: Pool, work: (client: PoolClient) => Promise<T>) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
export async function migrate(pool: Pool) {
  const root = new URL("../migrations/", import.meta.url);
  await transaction(pool, async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(721804)");
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY, digest text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    for (const name of (await readdir(root)).filter((n) => n.endsWith(".sql")).sort()) {
      const sql = (await readFile(new URL(name, root), "utf8")).replaceAll("\r\n", "\n");
      const digest = createHash("sha256").update(sql).digest("hex");
      const applied = await client.query("SELECT digest FROM schema_migrations WHERE name=$1", [
        name,
      ]);
      if (applied.rowCount) {
        if (applied.rows[0].digest !== digest) throw Error("Changed migration " + name);
        continue;
      }
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations(name,digest) VALUES ($1,$2)", [
        name,
        digest,
      ]);
    }
  });
}
