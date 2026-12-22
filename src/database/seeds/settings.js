import db from "../db.js";
import { settings } from "../schema/index.js";

export async function seedSettings() {
  console.log("[SEED] Seeding default system settings...");

  const existingGroupRules = await db.query.settings.findFirst({
    where: (s, { eq }) => eq(s.type_content, "group.rules"),
  });

  if (!existingGroupRules) {
    await db.insert(settings).values({
      type_content: "group.rules",
      content: {
        min_members: 2,
        max_members: 4,
        max_active_groups_per_office: 5,
        allow_cross_class: true,
      },
    });
    console.log("[SUCCESS] Default setting 'group.rules' seeded");
  } else {
    console.log("[INFO] Setting 'group.rules' already exists");
  }

  const existingLetterConfig = await db.query.settings.findFirst({
    where: (s, { eq }) => eq(s.type_content, "letter.template"),
  });

  if (!existingLetterConfig) {
    await db.insert(settings).values({
      type_content: "letter.template",
      content: {
        school_name: "SMK NEGERI CAKRAWALA",
        school_address: "Jl. Pendidikan No. 45, Jakarta",
        school_phone: "(021) 555-0199",
        school_email: "info@smk-cakrawala.sch.id",
        school_website: "https://smk-cakrawala.sch.id",
        signatory_name: "Drs. Budi Setiawan, M.Kom",
        signatory_nip: "198001012005011001",
        signatory_position: "Kepala Hubungan Industri (Hubin)",
        default_signature_type: "manual",
        docx_key: null,
      },
    });
    console.log("[SUCCESS] Default setting 'letter.template' seeded");
  } else {
    console.log("[INFO] Setting 'letter.template' already exists");
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  seedSettings()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[ERROR] Seed settings failed:", err);
      process.exit(1);
    });
}
