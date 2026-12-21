import type { Pool, PoolClient } from "pg";
import { profile, type Profile } from "@craveos/contracts";

export async function readProfile(db: Pool | PoolClient, id: string) {
  const { rows } = await db.query(
    `SELECT display_name AS "displayName",city,diet,budget_paise/100 as budget,
 ARRAY(SELECT allergen FROM user_allergens WHERE user_id=$1 ORDER BY allergen) AS allergens
 FROM profiles JOIN preferences USING(user_id) WHERE user_id=$1`,
    [id],
  );
  return profile.parse(rows[0]);
}
export async function saveProfile(c: PoolClient, id: string, input: Profile) {
  await c.query(
    "INSERT INTO profiles VALUES($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name,city=excluded.city",
    [id, input.displayName, input.city],
  );
  await c.query(
    "INSERT INTO preferences VALUES($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET diet=excluded.diet,budget_paise=excluded.budget_paise",
    [id, input.diet, input.budget === null ? null : input.budget * 100],
  );
  await c.query("DELETE FROM user_allergens WHERE user_id=$1", [id]);
  await c.query("INSERT INTO user_allergens SELECT $1,unnest($2::text[])", [id, input.allergens]);
}
