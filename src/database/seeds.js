import db from "./db.js";
import { users } from "./schema/index.js";
import { seedSettings } from "./seeds/settings.js";
import { seedUsers } from "./seeds/users.js";

/**
 * Main database seeder script.
 * Rules:
 * 1. Checks if users count in database is less than 1.
 * 2. If users count < 1, executes seedUsers and seedSettings.
 * 3. If users exist (count >= 1), skips user seed and ensures settings are present.
 */
export async function runSeeds() {
  console.log("[SEED] Checking database user population before seeding...");

  try {
    const userRecords = await db.select({ id: users.id }).from(users).limit(1);
    const userCount = userRecords.length;

    console.log(`[INFO] Current user count: ${userCount}`);

    if (userCount < 1) {
      console.log(
        "[INFO] Database has less than 1 user. Running complete default seeders...",
      );
      await seedUsers();
      await seedSettings();
      console.log("[SUCCESS] Seeding completed successfully.");
    } else {
      console.log(
        "[INFO] Users already exist (count >= 1). Ensuring system settings are up to date...",
      );
      await seedSettings();
      console.log("[SUCCESS] Database settings verification complete.");
    }
  } catch (err) {
    console.error("[ERROR] Failed while running seeds:", err);
    throw err;
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  runSeeds()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[FATAL] Seed error:", err);
      process.exit(1);
    });
}
