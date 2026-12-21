import { expect, it } from "vitest";
import { connectDatabase, migrate, transaction } from "../../packages/database/src";
it.runIf(process.env.TEST_DATABASE_URL)(
  "reapplies migrations safely and rolls back orphan rows",
  async () => {
    const db = connectDatabase(process.env.TEST_DATABASE_URL!, () => {});
    try {
      await migrate(db.pool);
      await migrate(db.pool);
      await expect(
        transaction(db.pool, async (c) => {
          await c.query("insert into conversation_sessions(user_id) values(gen_random_uuid())");
        }),
      ).rejects.toMatchObject({ code: "23503" });
      await expect(db.pool.query("select -1::int as n where (-1)::paise<0")).rejects.toMatchObject({
        code: "23514",
      });
    } finally {
      await db.close();
    }
  },
);
