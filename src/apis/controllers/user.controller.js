import argon2 from "argon2";
import { and, desc, eq, ilike, isNotNull, isNull, lt, or } from "drizzle-orm";
import db from "../../database/db.js";
import { users } from "../../database/schema/users.js";

// Helper function to parse CSV lines safely
function parseCSV(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  const parseLine = (line) => {
    const values = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        values.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    return values;
  };

  return lines.map(parseLine);
}

export async function getUserById(c) {
  try {
    const id = c.req.param("id");
    const [user] = await db
      .select({
        id: users.id,
        username: users.username,
        full_name: users.full_name,
        class_name: users.class_name,
        nis_nip: users.nis_nip,
        role: users.role,
        group_id: users.group_id,
        created_at: users.created_at,
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (!user) {
      return c.json(
        {
          error: {
            status: 404,
            message: "User not found",
          },
        },
        404,
      );
    }

    return c.json({
      data: user,
    });
  } catch (err) {
    console.error("getUserById error:", err);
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

export async function updateUser(c) {
  try {
    const authUser = c.get("user");
    const id = c.req.param("id");

    // Only teacher or self can update
    if (authUser?.role !== "teacher" && authUser?.id !== id) {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: You cannot update another user's profile",
          },
        },
        403,
      );
    }

    const body = await c.req.json();
    const { full_name, class_name, nis_nip, password } = body;

    const updatePayload = {
      updated_at: new Date(),
    };

    if (full_name !== undefined) updatePayload.full_name = full_name;
    if (class_name !== undefined) updatePayload.class_name = class_name;
    if (nis_nip !== undefined) updatePayload.nis_nip = nis_nip;
    if (password) {
      updatePayload.password_hash = await argon2.hash(password);
    }

    const [updated] = await db
      .update(users)
      .set(updatePayload)
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        username: users.username,
        full_name: users.full_name,
        class_name: users.class_name,
        nis_nip: users.nis_nip,
        role: users.role,
        group_id: users.group_id,
        updated_at: users.updated_at,
      });

    if (!updated) {
      return c.json(
        {
          error: {
            status: 404,
            message: "User not found",
          },
        },
        404,
      );
    }

    return c.json({
      data: updated,
    });
  } catch (err) {
    console.error("updateUser error:", err);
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

export async function deleteUser(c) {
  try {
    const authUser = c.get("user");
    if (authUser?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can delete users",
          },
        },
        403,
      );
    }

    const id = c.req.param("id");

    if (id === authUser.id) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Cannot delete your own teacher account",
          },
        },
        400,
      );
    }

    const [deleted] = await db
      .delete(users)
      .where(eq(users.id, id))
      .returning({ id: users.id });

    if (!deleted) {
      return c.json(
        {
          error: {
            status: 404,
            message: "User not found",
          },
        },
        404,
      );
    }

    return c.json({
      data: {
        success: true,
        message: "User deleted successfully",
      },
    });
  } catch (err) {
    console.error("deleteUser error:", err);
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

async function createUserWithRole(c, role) {
  try {
    const authUser = c.get("user");
    if (authUser?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can create user accounts",
          },
        },
        403,
      );
    }

    const body = await c.req.json();
    const username = (body.username || body.nis_nip || "").trim();
    const fullName = (body.full_name || "").trim();

    if (!username) {
      return c.json(
        {
          error: {
            status: 400,
            message: "username or nis_nip is required",
          },
        },
        400,
      );
    }
    if (!body.password || body.password.length < 6) {
      return c.json(
        {
          error: {
            status: 400,
            message: "password must be at least 6 characters",
          },
        },
        400,
      );
    }
    if (!fullName) {
      return c.json(
        {
          error: {
            status: 400,
            message: "full_name is required",
          },
        },
        400,
      );
    }

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (existing) {
      return c.json(
        {
          error: {
            status: 409,
            message: "Username already exists",
          },
        },
        409,
      );
    }

    const [created] = await db
      .insert(users)
      .values({
        username,
        password_hash: await argon2.hash(body.password),
        full_name: fullName,
        class_name: role === "student" ? body.class_name || null : null,
        nis_nip: body.nis_nip || null,
        role,
      })
      .returning({
        id: users.id,
        username: users.username,
        full_name: users.full_name,
        class_name: users.class_name,
        nis_nip: users.nis_nip,
        role: users.role,
        group_id: users.group_id,
        created_at: users.created_at,
      });

    return c.json({ data: created }, 201);
  } catch (err) {
    console.error("createUser error:", err);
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

export async function createStudent(c) {
  return createUserWithRole(c, "student");
}

export async function createTeacher(c) {
  return createUserWithRole(c, "teacher");
}

export async function listStudents(c) {
  try {
    const query = c.req.query();
    const limit = Math.min(
      Math.max(Number.parseInt(query.limit, 10) || 30, 1),
      100,
    );
    const id_next = query.id_next || null;
    const search = query.search?.trim();
    const hasGroup = query.has_group;

    const filters = [eq(users.role, "student")];

    if (id_next) {
      filters.push(lt(users.id, id_next));
    }

    if (search) {
      filters.push(
        or(
          ilike(users.full_name, `%${search}%`),
          ilike(users.username, `%${search}%`),
          ilike(users.nis_nip, `%${search}%`),
        ),
      );
    }

    if (hasGroup === "true") {
      filters.push(isNotNull(users.group_id));
    } else if (hasGroup === "false") {
      filters.push(isNull(users.group_id));
    }

    const items = await db
      .select({
        id: users.id,
        username: users.username,
        full_name: users.full_name,
        class_name: users.class_name,
        nis_nip: users.nis_nip,
        role: users.role,
        group_id: users.group_id,
        created_at: users.created_at,
      })
      .from(users)
      .where(and(...filters))
      .orderBy(desc(users.id))
      .limit(limit + 1);

    let nextCursor = null;
    if (items.length > limit) {
      const nextItem = items.pop();
      nextCursor = nextItem.id;
    }

    return c.json({
      list: items,
      id_next: nextCursor,
    });
  } catch (err) {
    console.error("listStudents error:", err);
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

export async function listTeachers(c) {
  try {
    const query = c.req.query();
    const limit = Math.min(
      Math.max(Number.parseInt(query.limit, 10) || 30, 1),
      100,
    );
    const id_next = query.id_next || null;
    const search = query.search?.trim();

    const filters = [eq(users.role, "teacher")];

    if (id_next) {
      filters.push(lt(users.id, id_next));
    }

    if (search) {
      filters.push(
        or(
          ilike(users.full_name, `%${search}%`),
          ilike(users.username, `%${search}%`),
          ilike(users.nis_nip, `%${search}%`),
        ),
      );
    }

    const items = await db
      .select({
        id: users.id,
        username: users.username,
        full_name: users.full_name,
        nis_nip: users.nis_nip,
        role: users.role,
        created_at: users.created_at,
      })
      .from(users)
      .where(and(...filters))
      .orderBy(desc(users.id))
      .limit(limit + 1);

    let nextCursor = null;
    if (items.length > limit) {
      const nextItem = items.pop();
      nextCursor = nextItem.id;
    }

    return c.json({
      list: items,
      id_next: nextCursor,
    });
  } catch (err) {
    console.error("listTeachers error:", err);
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

export async function batchImportStudents(c) {
  try {
    const body = await c.req.parseBody();
    const file = body.file;

    if (!file) {
      return c.json(
        {
          error: {
            status: 400,
            message: "CSV file is required in 'file' field",
          },
        },
        400,
      );
    }

    let csvContent = "";
    if (typeof file === "string") {
      csvContent = file;
    } else if (file && typeof file.text === "function") {
      csvContent = await file.text();
    } else if (file?.arrayBuffer) {
      const buffer = await file.arrayBuffer();
      csvContent = new TextDecoder().decode(buffer);
    } else {
      return c.json(
        {
          error: {
            status: 400,
            message: "Invalid file format",
          },
        },
        400,
      );
    }

    const parsedRows = parseCSV(csvContent);
    if (parsedRows.length === 0) {
      return c.json(
        {
          error: {
            status: 400,
            message: "CSV file is empty",
          },
        },
        400,
      );
    }

    // Check if header row exists
    let dataRows = parsedRows;
    const firstRowHeader = dataRows[0].map((h) => h.toLowerCase());
    if (
      firstRowHeader.includes("username") ||
      firstRowHeader.includes("nis_nip")
    ) {
      dataRows = dataRows.slice(1);
    }

    if (dataRows.length === 0) {
      return c.json(
        {
          error: {
            status: 400,
            message: "No data rows found in CSV",
          },
        },
        400,
      );
    }

    // Columns: username, password, full_name, class_name, nis_nip
    const insertPayloads = [];
    for (const row of dataRows) {
      const [username, password, full_name, class_name, nis_nip] = row;
      if (!username || !password || !full_name) {
        continue; // skip incomplete rows
      }

      const password_hash = await argon2.hash(password);
      insertPayloads.push({
        username,
        password_hash,
        full_name,
        class_name: class_name || null,
        nis_nip: nis_nip || null,
        role: "student",
      });
    }

    if (insertPayloads.length === 0) {
      return c.json(
        {
          error: {
            status: 400,
            message: "No valid student records found to import",
          },
        },
        400,
      );
    }

    // Bulk insert with ON CONFLICT DO UPDATE or DO NOTHING
    await db.insert(users).values(insertPayloads).onConflictDoNothing({
      target: users.username,
    });

    return c.json({
      data: {
        imported: insertPayloads.length,
        message: "Students imported successfully",
      },
    });
  } catch (err) {
    console.error("batchImportStudents error:", err);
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

export async function batchImportTeachers(c) {
  try {
    const body = await c.req.parseBody();
    const file = body.file;

    if (!file) {
      return c.json(
        {
          error: {
            status: 400,
            message: "CSV file is required in 'file' field",
          },
        },
        400,
      );
    }

    let csvContent = "";
    if (typeof file === "string") {
      csvContent = file;
    } else if (file && typeof file.text === "function") {
      csvContent = await file.text();
    } else if (file?.arrayBuffer) {
      const buffer = await file.arrayBuffer();
      csvContent = new TextDecoder().decode(buffer);
    } else {
      return c.json(
        {
          error: {
            status: 400,
            message: "Invalid file format",
          },
        },
        400,
      );
    }

    const parsedRows = parseCSV(csvContent);
    if (parsedRows.length === 0) {
      return c.json(
        {
          error: {
            status: 400,
            message: "CSV file is empty",
          },
        },
        400,
      );
    }

    // Check if header row exists
    let dataRows = parsedRows;
    const firstRowHeader = dataRows[0].map((h) => h.toLowerCase());
    if (
      firstRowHeader.includes("username") ||
      firstRowHeader.includes("nis_nip")
    ) {
      dataRows = dataRows.slice(1);
    }

    if (dataRows.length === 0) {
      return c.json(
        {
          error: {
            status: 400,
            message: "No data rows found in CSV",
          },
        },
        400,
      );
    }

    // Columns: username, password, full_name, nis_nip
    const insertPayloads = [];
    for (const row of dataRows) {
      const [username, password, full_name, nis_nip] = row;
      if (!username || !password || !full_name) {
        continue;
      }

      const password_hash = await argon2.hash(password);
      insertPayloads.push({
        username,
        password_hash,
        full_name,
        nis_nip: nis_nip || null,
        role: "teacher",
      });
    }

    if (insertPayloads.length === 0) {
      return c.json(
        {
          error: {
            status: 400,
            message: "No valid teacher records found to import",
          },
        },
        400,
      );
    }

    await db.insert(users).values(insertPayloads).onConflictDoNothing({
      target: users.username,
    });

    return c.json({
      data: {
        imported: insertPayloads.length,
        message: "Teachers imported successfully",
      },
    });
  } catch (err) {
    console.error("batchImportTeachers error:", err);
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
