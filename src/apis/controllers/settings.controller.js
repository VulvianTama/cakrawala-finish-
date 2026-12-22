import db from "../../database/db.js";
import { settings } from "../../database/schema/settings.js";
import { FileExists } from "../../lib/s3.js";

// NOTE: group.rules intentionally has NO default here. Missing/invalid
// group.rules must surface as absent so the frontend can show the blocked
// "teacher must repair settings" state and group creation can fail closed.
const DEFAULT_SETTINGS = {
  "letter.template": {
    header: "SURAT PENGANTAR PRAKTEK KERJA LAPANGAN",
    school_name: "SMK NEGERI",
    address: "",
    contact: "",
  },
};

export async function getSettings(c) {
  try {
    const list = await db.select().from(settings);

    // Build a map of existing settings
    const settingsMap = {};
    for (const item of list) {
      settingsMap[item.type_content] = item.content;
    }

    // Merge with defaults if not present
    for (const [key, defaultValue] of Object.entries(DEFAULT_SETTINGS)) {
      if (!settingsMap[key]) {
        settingsMap[key] = defaultValue;
      }
    }

    return c.json({
      data: {
        list,
        settings: settingsMap,
      },
      list,
    });
  } catch (err) {
    console.error("getSettings error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function updateSettings(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can update settings",
          },
        },
        403,
      );
    }

    const type = c.req.param("type");
    if (!type) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Setting type is required",
          },
        },
        400,
      );
    }

    const body = await c.req.json();
    const content = body.content !== undefined ? body.content : body;

    if (type === "group.rules") {
      const { min_members: min, max_members: max } = content || {};
      if (
        !Number.isInteger(min) ||
        !Number.isInteger(max) ||
        min < 1 ||
        max < 1 ||
        min > max
      ) {
        return c.json(
          {
            error: {
              status: 400,
              message:
                "group.rules requires integer min_members and max_members >= 1 with min_members <= max_members",
            },
          },
          400,
        );
      }
    }

    const templateFileKey = content?.file_key || content?.docx_key;
    if (type === "letter.template" && templateFileKey) {
      const fileKey = String(templateFileKey);
      if (
        !fileKey.startsWith("template_letters/") ||
        !fileKey.toLowerCase().endsWith(".docx")
      ) {
        return c.json(
          {
            error: {
              status: 400,
              message:
                "letter.template file_key must be a .docx file under template_letters/",
            },
          },
          400,
        );
      }
      const exists = await FileExists(fileKey);
      if (exists !== true) {
        return c.json(
          {
            error: {
              status: 400,
              message: "Template file not found in storage",
            },
          },
          400,
        );
      }
    }

    const [upserted] = await db
      .insert(settings)
      .values({
        type_content: type,
        content: content,
      })
      .onConflictDoUpdate({
        target: settings.type_content,
        set: {
          content: content,
          updated_at: new Date(),
        },
      })
      .returning();

    return c.json({
      data: upserted,
    });
  } catch (err) {
    console.error("updateSettings error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}
