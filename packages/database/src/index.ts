import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import { Pool as NeonPool } from "@neondatabase/serverless";

// A Space cannot open a direct TCP connection to Postgres on 5432.
export function useNeonSocket(connectionString: string) {
  const url = new URL(connectionString);
  return url.hostname.endsWith(".neon.tech") && url.searchParams.get("sslmode") === "verify-full";
}

export function connectDatabase(connectionString: string, onPoolError: () => void) {
  const options = {
    connectionString,
    max: 5,
    connectionTimeoutMillis: useNeonSocket(connectionString) ? 10000 : 2000,
    query_timeout: 2500,
    statement_timeout: 2000,
  };
  // Both drivers implement pg query/connect/release. Their private stream types differ.
  const pool = useNeonSocket(connectionString)
    ? (new NeonPool(options) as unknown as Pool)
    : new Pool(options);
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
