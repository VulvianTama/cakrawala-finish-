import argon2 from "argon2";
import db from "../db.js";
import { users } from "../schema/index.js";

export async function seedUsers() {
  console.log("[SEED] Seeding default teacher/admin user...");

  const defaultTeacherUsername = "guru_admin";
  const defaultTeacherPassword = "password123";
  const defaultTeacherNip = "198001012005011001";
  const defaultTeacherFullName = "Drs. Budi Setiawan, M.Kom";

  const passwordHash = await argon2.hash(defaultTeacherPassword);

  const existingTeacher = await db.query.users.findFirst({
    where: (u, { eq }) => eq(u.username, defaultTeacherUsername),
  });

  if (!existingTeacher) {
    await db.insert(users).values({
      username: defaultTeacherUsername,
      password_hash: passwordHash,
      full_name: defaultTeacherFullName,
      nis_nip: defaultTeacherNip,
      role: "teacher",
      class_name: null,
      group_id: null,
    });
    console.log(
      `[SUCCESS] Default teacher seeded: ${defaultTeacherUsername} / ${defaultTeacherPassword}`,
    );
  } else {
    console.log(
      `[INFO] Default teacher already exists: ${defaultTeacherUsername}`,
    );
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  seedUsers()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[ERROR] Seed users failed:", err);
      process.exit(1);
    });
}
