import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { Pool } from "pg";

export function connectDatabase(connectionString: string, onPoolError: () => void) {
  const pool = new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 2000,
    query_timeout: 2500,
    statement_timeout: 2000,
  });
  pool.on("error", onPoolError);
  const db = drizzle(pool);
  return {
    pool,
    db,
    async probe() {
      await db.execute(sql`select 1`);
    },
    close: () => pool.end(),
  };
}

export { migrate, transaction } from "./migrate.js";
