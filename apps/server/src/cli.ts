import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { readConfig } from "@craveos/config";
import { connectDatabase, migrate } from "@craveos/database";
import { loadDataset } from "./modules/catalogue/dataset.js";
import { seed } from "./modules/catalogue/seed.js";
config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });
async function run() {
  const command = process.argv[2];
  if (command === "download") {
    await loadDataset(true);
    console.log("Archive verified");
    return;
  }
  const db = connectDatabase(readConfig(process.env).DATABASE_URL, () =>
    console.error("Pool failure"),
  );
  try {
    await migrate(db.pool);
    if (command === "seed") {
      const data = await loadDataset(process.argv.includes("--download"));
      await seed(db.pool, data);
      console.log(
        "Imported",
        data.restaurants.length,
        "restaurants and",
        data.dishes.length,
        "dishes. Validated",
        data.intents.length,
        "intents.",
      );
    }
  } finally {
    await db.close();
  }
}
run().catch((error) => {
  console.error("Database or dataset command failed", error.code ?? error.name);
  process.exitCode = 1;
});
