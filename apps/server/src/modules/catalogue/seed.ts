import { transaction } from "@craveos/database";
import type { Pool } from "pg";
import type { loadDataset } from "./dataset.js";

export async function seed(pool: Pool, data: Awaited<ReturnType<typeof loadDataset>>) {
  await transaction(pool, async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(721805)");
    await client.query(
      `INSERT INTO restaurants(id,name,city,cuisine,description,lat,lng,rating,opens,closes,is_open,price_band,imported_name)
 SELECT id,name,city,cuisine,description,lat,lng,rating,split_part(open_hours,'-',1)::time,split_part(open_hours,'-',2)::time,is_open,price_band,name
 FROM jsonb_to_recordset($1) AS r(id text,name text,city city,cuisine text,description text,lat float8,lng float8,rating numeric,open_hours text,is_open boolean,price_band int)
 ON CONFLICT(id) DO UPDATE SET (imported_name,name,city,cuisine,description,lat,lng,rating,opens,closes,is_open,price_band)=
 (excluded.name,excluded.name,excluded.city,excluded.cuisine,excluded.description,excluded.lat,excluded.lng,excluded.rating,excluded.opens,excluded.closes,excluded.is_open,excluded.price_band)`,
      [JSON.stringify(data.restaurants)],
    );
    const dishes = JSON.stringify(data.dishes);
    await client.query(
      `INSERT INTO dishes(id,restaurant_id,name,veg_type,jain_friendly,spice_level,price_paise,prep_minutes,rating,declared_allergens,imported_name) SELECT id,restaurant_id,name,veg_type,jain_friendly,spice_level,price*100,prep_minutes,rating,allergens,name
 FROM jsonb_to_recordset($1) AS d(id text,restaurant_id text,name text,veg_type text,jain_friendly boolean,spice_level int,price int,prep_minutes int,rating numeric,allergens text[])
 ON CONFLICT(id) DO UPDATE SET (declared_allergens,imported_name,restaurant_id,name,veg_type,jain_friendly,spice_level,price_paise,prep_minutes,rating)=
 (excluded.declared_allergens,excluded.name,excluded.restaurant_id,excluded.name,excluded.veg_type,excluded.jain_friendly,excluded.spice_level,excluded.price_paise,excluded.prep_minutes,excluded.rating)`,
      [dishes],
    );
    await client.query("DELETE FROM dish_allergens WHERE dish_id=ANY($1)", [
      data.dishes.map((d) => d.id),
    ]);
    await client.query(
      `INSERT INTO dish_allergens SELECT id,unnest(allergens) FROM jsonb_to_recordset($1) AS d(id text,allergens text[])`,
      [dishes],
    );
  });
}
