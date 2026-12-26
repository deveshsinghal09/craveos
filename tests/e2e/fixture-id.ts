import type { connectDatabase } from "../../packages/database/src";

// Real tools validate D + four digits. Each parallel project uses its own range.
// Skip IDs left by an interrupted run without touching existing rows.
export async function fixtureDishId(
  db: ReturnType<typeof connectDatabase>,
  scenario: "approval" | "genie",
  mobile: boolean,
) {
  const end = (scenario === "approval" ? 9999 : 9799) - (mobile ? 100 : 0);
  const { rows } = await db.pool.query<{ id: string }>(
    `
   SELECT 'D'||n AS id FROM generate_series($1::integer,$2::integer,-1) AS n
   WHERE NOT EXISTS (SELECT 1 FROM dishes WHERE id='D'||n)
   ORDER BY n DESC LIMIT 1`,
    [end, end - 99],
  );
  if (!rows[0]) throw Error("No free test dish IDs in " + scenario + " range");
  return rows[0].id;
}
