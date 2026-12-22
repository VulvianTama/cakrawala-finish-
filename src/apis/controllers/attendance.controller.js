import {
  and,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lt,
  lte,
  or,
} from "drizzle-orm";
import db from "../../database/db.js";
import { attendances } from "../../database/schema/attendances.js";
import { groups } from "../../database/schema/groups.js";
import { users } from "../../database/schema/users.js";
import {
  validateAttendanceMedia,
  validateEvidenceFile,
} from "../../lib/media.js";

const BUSINESS_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Jakarta";

// Helper to get current parts in business timezone
function getNowPartsInTimezone() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(now);
  const partMap = {};
  for (const p of parts) {
    partMap[p.type] = p.value;
  }
  return {
    year: partMap.year,
    month: partMap.month,
    day: partMap.day,
    hour: Number.parseInt(partMap.hour, 10),
    minute: Number.parseInt(partMap.minute, 10),
  };
}

// Helper to check server time window (01:00 - 23:59) in business timezone
function isWithinTimeWindow() {
  const { hour, minute } = getNowPartsInTimezone();
  const currentMinutes = hour * 60 + minute;

  const startMinutes = 1 * 60; // 01:00
  const endMinutes = 23 * 60 + 59; // 23:59

  return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
}

// Helper to get today's date formatted as YYYY-MM-DD in business timezone
function getTodayDateString() {
  const { year, month, day } = getNowPartsInTimezone();
  return `${year}-${month}-${day}`;
}

export async function getTodayAttendance(c) {
  try {
    const user = c.get("user");
    const today = getTodayDateString();

    const [todayRecord] = await db
      .select()
      .from(attendances)
      .where(and(eq(attendances.user_id, user.id), eq(attendances.date, today)))
      .limit(1);

    return c.json({
      data: todayRecord || null,
    });
  } catch (err) {
    console.error("getTodayAttendance error:", err);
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

export async function listAttendances(c) {
  try {
    const query = c.req.query();
    const limit = Math.min(
      Math.max(Number.parseInt(query.limit, 10) || 30, 1),
      100,
    );
    const id_next = query.id_next || null;
    const group_id = query.group_id;
    const date = query.date;
    const status = query.status;
    const user_id = query.user_id;

    const filters = [];

    if (id_next) {
      filters.push(lt(attendances.id, id_next));
    }

    if (date) {
      filters.push(eq(attendances.date, date));
    }

    if (status) {
      filters.push(eq(attendances.status, status));
    }

    if (user_id) {
      filters.push(eq(attendances.user_id, user_id));
    }

    const search = query.search?.trim();
    if (search) {
      const pattern = `%${search}%`;
      const hits = await db
        .select({ id: users.id })
        .from(users)
        .where(
          or(
            ilike(users.full_name, pattern),
            ilike(users.username, pattern),
            ilike(users.nis_nip, pattern),
          ),
        )
        .limit(100);
      const hitIds = hits.map((h) => h.id);
      if (hitIds.length === 0) {
        return c.json({
          list: [],
          id_next: null,
        });
      }
      filters.push(inArray(attendances.user_id, hitIds));
    }

    // If filtering by group_id, find users belonging to that group
    if (group_id) {
      const groupUsers = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.group_id, group_id));

      const memberIds = groupUsers.map((u) => u.id);
      if (memberIds.length === 0) {
        return c.json({
          list: [],
          id_next: null,
        });
      }
      filters.push(inArray(attendances.user_id, memberIds));
    }

    const items = await db.query.attendances.findMany({
      where: filters.length > 0 ? and(...filters) : undefined,
      orderBy: [desc(attendances.id)],
      limit: limit + 1,
      with: {
        user: {
          columns: {
            id: true,
            username: true,
            full_name: true,
            class_name: true,
            nis_nip: true,
            group_id: true,
          },
        },
      },
    });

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
    console.error("listAttendances error:", err);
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

export async function submitAttendance(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "student") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only students can submit attendance",
          },
        },
        403,
      );
    }

    // 1. Check user has group and group status === 'accept'
    const [freshUser] = await db
      .select({ group_id: users.group_id })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    if (!freshUser?.group_id) {
      return c.json(
        {
          error: {
            status: 400,
            message:
              "Attendance only permitted for accepted groups: user has no group",
          },
        },
        400,
      );
    }

    const [group] = await db
      .select({ status: groups.status })
      .from(groups)
      .where(eq(groups.id, freshUser.group_id))
      .limit(1);

    if (group?.status !== "accept") {
      return c.json(
        {
          error: {
            status: 400,
            message: "Attendance only permitted for accepted groups",
          },
        },
        400,
      );
    }

    // 2. Check time window
    if (!isWithinTimeWindow()) {
      return c.json(
        {
          error: {
            status: 400,
            message:
              "Attendance submission is only allowed between 01:00 and 23:59",
          },
        },
        400,
      );
    }

    // 3. Check if date is covered by an active absence record
    const today = getTodayDateString();
    const [coveringAbsence] = await db
      .select({ id: attendances.id })
      .from(attendances)
      .where(
        and(
          eq(attendances.user_id, user.id),
          inArray(attendances.status, ["sick", "permission"]),
          lte(attendances.date, today),
          or(isNull(attendances.end_date), gte(attendances.end_date, today)),
        ),
      )
      .limit(1);

    if (coveringAbsence) {
      return c.json(
        {
          error: {
            status: 400,
            message:
              "Attendance cannot be submitted on a date covered by an active absence record.",
          },
        },
        400,
      );
    }

    // 4. Check if already submitted today
    const [existing] = await db
      .select({ id: attendances.id })
      .from(attendances)
      .where(and(eq(attendances.user_id, user.id), eq(attendances.date, today)))
      .limit(1);

    if (existing) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Attendance already submitted for today",
          },
        },
        400,
      );
    }

    const body = await c.req.json();
    const { latitude, longitude, file_key, image_key } = body;
    const mediaKey = file_key || image_key;

    if (!mediaKey) {
      return c.json(
        {
          error: {
            status: 400,
            message:
              "file_key (photo or video evidence) is required for attendance",
          },
        },
        400,
      );
    }

    const mediaCheck = await validateAttendanceMedia(mediaKey);
    if (!mediaCheck.ok) {
      return c.json(
        {
          error: {
            status: 400,
            message: mediaCheck.message,
          },
        },
        400,
      );
    }

    // 5. Insert record
    const [newAttendance] = await db
      .insert(attendances)
      .values({
        user_id: user.id,
        date: today,
        status: "present",
        latitude: latitude ? Number.parseFloat(latitude) : null,
        longitude: longitude ? Number.parseFloat(longitude) : null,
        file_key: mediaKey,
        image_key: mediaKey,
      })
      .returning();

    return c.json(
      {
        data: newAttendance,
      },
      201,
    );
  } catch (err) {
    console.error("submitAttendance error:", err);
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

export async function submitAbsence(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "student") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only students can submit absence",
          },
        },
        403,
      );
    }

    // 1. Check user has group and group status === 'accept'
    const [freshUser] = await db
      .select({ group_id: users.group_id })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    if (!freshUser?.group_id) {
      return c.json(
        {
          error: {
            status: 400,
            message:
              "Absence only permitted for accepted groups: user has no group",
          },
        },
        400,
      );
    }

    const [group] = await db
      .select({ status: groups.status })
      .from(groups)
      .where(eq(groups.id, freshUser.group_id))
      .limit(1);

    if (group?.status !== "accept") {
      return c.json(
        {
          error: {
            status: 400,
            message: "Absence only permitted for accepted groups",
          },
        },
        400,
      );
    }

    // 2. Check time window
    if (!isWithinTimeWindow()) {
      return c.json(
        {
          error: {
            status: 400,
            message:
              "Absence submission is only allowed between 01:00 and 23:59",
          },
        },
        400,
      );
    }

    const body = await c.req.json();
    const reasonType = body.reason_type || body.status;
    const reasonText = body.reason || body.notes;
    const evidenceKey = body.file_key || body.document_key || null;
    const endDate = body.end_date || null;

    if (!reasonType) {
      return c.json(
        {
          error: {
            status: 400,
            message: "reason_type is required",
          },
        },
        400,
      );
    }

    if (!reasonText || reasonText.trim().length < 30) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Reason must be at least 30 characters",
          },
        },
        400,
      );
    }

    const today = getTodayDateString();

    // Validate end_date if provided (max 40 calendar days from today, not before today)
    if (endDate) {
      const todayDate = new Date(today);
      const targetEndDate = new Date(endDate);
      const diffDays = Math.ceil(
        (targetEndDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24),
      );

      if (diffDays < 0) {
        return c.json(
          {
            error: {
              status: 400,
              message: "end_date cannot be earlier than start date (today).",
            },
          },
          400,
        );
      }

      if (diffDays > 40) {
        return c.json(
          {
            error: {
              status: 400,
              message:
                "end_date cannot exceed 40 calendar days from the current business date.",
            },
          },
          400,
        );
      }
    }

    // Check if already submitted attendance or absence today
    const [existing] = await db
      .select({ id: attendances.id })
      .from(attendances)
      .where(and(eq(attendances.user_id, user.id), eq(attendances.date, today)))
      .limit(1);

    if (existing) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Attendance or absence record already submitted for today",
          },
        },
        400,
      );
    }

    if (evidenceKey) {
      const evidenceCheck = await validateEvidenceFile(evidenceKey);
      if (!evidenceCheck.ok) {
        return c.json(
          {
            error: {
              status: 400,
              message: evidenceCheck.message,
            },
          },
          400,
        );
      }
    }

    // 5. Insert record (no GPS required for absence)
    const [newAbsence] = await db
      .insert(attendances)
      .values({
        user_id: user.id,
        date: today,
        end_date: endDate,
        status: reasonType === "sick" ? "sick" : "permission",
        notes: reasonText.trim(),
        file_key: evidenceKey,
        document_key: evidenceKey,
        created_at: new Date(),
      })
      .returning();

    return c.json(
      {
        data: newAbsence,
      },
      201,
    );
  } catch (err) {
    console.error("submitAbsence error:", err);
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

export async function updateAbsence(c) {
  try {
    const user = c.get("user");
    const isTeacher = user?.role === "teacher";
    if (!isTeacher && user?.role !== "student") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only students or teachers can update records",
          },
        },
        403,
      );
    }

    const id = c.req.param("id");
    const [record] = await db
      .select({
        id: attendances.id,
        user_id: attendances.user_id,
        date: attendances.date,
        status: attendances.status,
        created_at: attendances.created_at,
      })
      .from(attendances)
      .where(eq(attendances.id, id))
      .limit(1);

    if (!record) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Absence record not found",
          },
        },
        404,
      );
    }

    if (!isTeacher) {
      if (record.user_id !== user.id) {
        return c.json(
          {
            error: {
              status: 403,
              message: "Forbidden: You do not own this absence record",
            },
          },
          403,
        );
      }

      if (!["sick", "permission"].includes(record.status)) {
        return c.json(
          {
            error: {
              status: 400,
              message: "Only absence records can be edited by students",
            },
          },
          400,
        );
      }

      // Grace period: within 1 hour (60 minutes)
      const createdAtMs = new Date(record.created_at).getTime();
      const nowMs = Date.now();
      if (nowMs - createdAtMs > 60 * 60 * 1000) {
        return c.json(
          {
            error: {
              status: 400,
              message: "Absence record cannot be edited after 1 hour",
            },
          },
          400,
        );
      }
    }

    const body = await c.req.json();
    const reasonType = body.reason_type || body.status;
    const reasonText = body.reason || body.notes;
    const evidenceKey = body.file_key || body.document_key;
    const endDate = body.end_date;

    const updatePayload = {
      updated_at: new Date(),
    };

    if (reasonType !== undefined) {
      updatePayload.status = reasonType === "sick" ? "sick" : "permission";
    }

    if (reasonText !== undefined) {
      if (record.status === "present") {
        if (reasonText.trim().length === 0) {
          return c.json(
            {
              error: {
                status: 400,
                message: "Correction note cannot be empty",
              },
            },
            400,
          );
        }
      } else if (reasonText.trim().length < 30) {
        return c.json(
          {
            error: {
              status: 400,
              message: "Reason must be at least 30 characters",
            },
          },
          400,
        );
      }
      updatePayload.notes = reasonText.trim();
    }

    if (evidenceKey) {
      const fileCheck =
        record.status === "present"
          ? await validateAttendanceMedia(evidenceKey)
          : await validateEvidenceFile(evidenceKey);
      if (!fileCheck.ok) {
        return c.json(
          {
            error: {
              status: 400,
              message: fileCheck.message,
            },
          },
          400,
        );
      }
    }

    if (evidenceKey !== undefined) {
      updatePayload.file_key = evidenceKey || null;
      updatePayload.document_key = evidenceKey || null;
    }

    if (endDate !== undefined) {
      if (endDate) {
        const todayDate = new Date(record.date);
        const targetEndDate = new Date(endDate);
        const diffDays = Math.ceil(
          (targetEndDate.getTime() - todayDate.getTime()) /
            (1000 * 60 * 60 * 24),
        );
        if (diffDays < 0 || diffDays > 40) {
          return c.json(
            {
              error: {
                status: 400,
                message:
                  "end_date must be between start date and at most 40 calendar days from start date.",
              },
            },
            400,
          );
        }
        updatePayload.end_date = endDate;
      } else {
        updatePayload.end_date = null;
      }
    }

    const [updatedRecord] = await db
      .update(attendances)
      .set(updatePayload)
      .where(eq(attendances.id, id))
      .returning();

    return c.json({
      data: updatedRecord,
    });
  } catch (err) {
    console.error("updateAbsence error:", err);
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

export async function deleteAbsence(c) {
  try {
    const user = c.get("user");
    const id = c.req.param("id");

    const [record] = await db
      .select({
        id: attendances.id,
        user_id: attendances.user_id,
        status: attendances.status,
        created_at: attendances.created_at,
      })
      .from(attendances)
      .where(eq(attendances.id, id))
      .limit(1);

    if (!record) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Absence record not found",
          },
        },
        404,
      );
    }

    const isTeacher = user?.role === "teacher";
    const isStudent = user?.role === "student";

    if (isStudent) {
      if (record.user_id !== user.id) {
        return c.json(
          {
            error: {
              status: 403,
              message: "Forbidden: You do not own this absence record",
            },
          },
          403,
        );
      }

      if (record.status === "present") {
        return c.json(
          {
            error: {
              status: 400,
              message:
                "Attendance records cannot be deleted by students. Contact a teacher.",
            },
          },
          400,
        );
      }

      const createdAtMs = new Date(record.created_at).getTime();
      const nowMs = Date.now();
      if (nowMs - createdAtMs > 60 * 60 * 1000) {
        return c.json(
          {
            error: {
              status: 400,
              message: "Absence record cannot be deleted after 1 hour",
            },
          },
          400,
        );
      }
    } else if (!isTeacher) {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Unauthorized to delete absence record",
          },
        },
        403,
      );
    }

    await db.delete(attendances).where(eq(attendances.id, id));

    return c.json({
      data: {
        success: true,
        message: "Record deleted successfully",
      },
    });
  } catch (err) {
    console.error("deleteAbsence error:", err);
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
