import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import configdb from "./init.js";

const pool = new Pool(configdb);
const db = drizzle(pool);

async function main() {
  console.log("Running Drizzle migrations...");
  try {
    await migrate(db, { migrationsFolder: "./src/database/drizzle" });
    console.log("Migrations completed successfully!");
  } catch (err) {
    if (
      err.message &&
      (err.message.includes("already exists") ||
        err.cause?.code === "42710" ||
        err.cause?.code === "42P07")
    ) {
      console.log("Schema / types already exist, continuing startup...");
    } else {
      throw err;
    }
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("Migration failed!");
  console.error(err);
  process.exit(1);
});
