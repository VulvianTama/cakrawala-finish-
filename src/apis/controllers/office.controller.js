import { and, desc, eq, ilike, lt, or } from "drizzle-orm";
import db from "../../database/db.js";
import { groups } from "../../database/schema/groups.js";
import { offices } from "../../database/schema/offices.js";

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

export async function getOfficeById(c) {
  try {
    const id = c.req.param("id");
    const [office] = await db
      .select()
      .from(offices)
      .where(eq(offices.id, id))
      .limit(1);

    if (!office) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Office not found",
          },
        },
        404,
      );
    }

    return c.json({
      data: office,
    });
  } catch (err) {
    console.error("getOfficeById error:", err);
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

export async function updateOffice(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can update office details",
          },
        },
        403,
      );
    }

    const id = c.req.param("id");
    const body = await c.req.json();
    const { name, address, field, phone, email, website, quota } = body;

    const updatePayload = {
      updated_at: new Date(),
    };

    if (name !== undefined) updatePayload.name = name;
    if (address !== undefined) updatePayload.address = address;
    if (field !== undefined) updatePayload.field = field;
    if (phone !== undefined) updatePayload.phone = phone;
    if (email !== undefined) updatePayload.email = email;
    if (website !== undefined) updatePayload.website = website;
    if (quota !== undefined)
      updatePayload.quota = quota ? Number.parseInt(quota, 10) : null;

    const [updated] = await db
      .update(offices)
      .set(updatePayload)
      .where(eq(offices.id, id))
      .returning();

    if (!updated) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Office not found",
          },
        },
        404,
      );
    }

    return c.json({
      data: updated,
    });
  } catch (err) {
    console.error("updateOffice error:", err);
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

export async function deleteOffice(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can delete offices",
          },
        },
        403,
      );
    }

    const id = c.req.param("id");

    // Check if any groups are registered to this office
    const [assignedGroup] = await db
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.office_id, id))
      .limit(1);

    if (assignedGroup) {
      return c.json(
        {
          error: {
            status: 409,
            message:
              "Cannot delete office: active groups are assigned to this office",
          },
        },
        409,
      );
    }

    const [deleted] = await db
      .delete(offices)
      .where(eq(offices.id, id))
      .returning({ id: offices.id });

    if (!deleted) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Office not found",
          },
        },
        404,
      );
    }

    return c.json({
      data: {
        success: true,
        message: "Office deleted successfully",
      },
    });
  } catch (err) {
    console.error("deleteOffice error:", err);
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

export async function listOffices(c) {
  try {
    const query = c.req.query();
    const limit = Math.min(
      Math.max(Number.parseInt(query.limit, 10) || 30, 1),
      100,
    );
    const id_next = query.id_next || null;
    const search = query.search?.trim();
    const isVerified = query.is_verified;

    const filters = [];

    if (id_next) {
      filters.push(lt(offices.id, id_next));
    }

    if (search) {
      filters.push(
        or(
          ilike(offices.name, `%${search}%`),
          ilike(offices.address, `%${search}%`),
          ilike(offices.field, `%${search}%`),
        ),
      );
    }

    if (isVerified === "true" || isVerified === true) {
      filters.push(eq(offices.is_verified, true));
    } else if (isVerified === "false" || isVerified === false) {
      filters.push(eq(offices.is_verified, false));
    }

    const items = await db
      .select()
      .from(offices)
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(desc(offices.is_verified), desc(offices.id))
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
    console.error("listOffices error:", err);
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

export async function createOffice(c) {
  try {
    const user = c.get("user");
    const body = await c.req.json();
    const { name, address, field, phone, email, website, quota } = body;

    if (!name || !address) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Office name and address are required",
          },
        },
        400,
      );
    }

    const is_verified = user?.role === "teacher";

    const [createdOffice] = await db
      .insert(offices)
      .values({
        name,
        address,
        field: field || null,
        phone: phone || null,
        email: email || null,
        website: website || null,
        quota: quota ? Number.parseInt(quota, 10) : null,
        is_verified,
        created_by: user?.id || null,
      })
      .returning();

    return c.json(
      {
        data: createdOffice,
      },
      201,
    );
  } catch (err) {
    console.error("createOffice error:", err);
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

export async function verifyOffice(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can verify offices",
          },
        },
        403,
      );
    }

    const id = c.req.param("id");
    if (!id) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Office id is required",
          },
        },
        400,
      );
    }

    const [updatedOffice] = await db
      .update(offices)
      .set({
        is_verified: true,
        updated_at: new Date(),
      })
      .where(eq(offices.id, id))
      .returning();

    if (!updatedOffice) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Office not found",
          },
        },
        404,
      );
    }

    return c.json({
      data: updatedOffice,
    });
  } catch (err) {
    console.error("verifyOffice error:", err);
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

export async function batchImportOffices(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can batch import offices",
          },
        },
        403,
      );
    }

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

    // Check if header row exists (name, address, field, phone, email, website, quota)
    let dataRows = parsedRows;
    const firstRowHeader = dataRows[0].map((h) => h.toLowerCase());
    if (firstRowHeader.includes("name") || firstRowHeader.includes("address")) {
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

    const insertPayloads = [];
    for (const row of dataRows) {
      const [name, address, field, phone, email, website, quota] = row;
      if (!name || !address) {
        continue;
      }

      insertPayloads.push({
        name,
        address,
        field: field || null,
        phone: phone || null,
        email: email || null,
        website: website || null,
        quota: quota ? Number.parseInt(quota, 10) : null,
        is_verified: true,
        created_by: user?.id || null,
      });
    }

    if (insertPayloads.length === 0) {
      return c.json(
        {
          error: {
            status: 400,
            message: "No valid office records found to import",
          },
        },
        400,
      );
    }

    await db.insert(offices).values(insertPayloads);

    return c.json({
      data: {
        imported: insertPayloads.length,
      },
    });
  } catch (err) {
    console.error("batchImportOffices error:", err);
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
