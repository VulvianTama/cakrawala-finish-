import { and, count, eq, gte, inArray } from "drizzle-orm";
import db from "../../database/db.js";
import { attendances } from "../../database/schema/attendances.js";
import { groups } from "../../database/schema/groups.js";
import { offices } from "../../database/schema/offices.js";
import { users } from "../../database/schema/users.js";

const BUSINESS_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Jakarta";

function getTodayDateString(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const map = {};
  for (const p of parts) map[p.type] = p.value;
  return `${map.year}-${map.month}-${map.day}`;
}

function shiftDateString(dateStr, deltaDays) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Teacher dashboard aggregates for /admin.
 * Response: counts by group status, students attached to accepted groups,
 * today's attendance coverage, unverified offices, and a 14-day daily series.
 */
export async function getDashboardStats(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can access dashboard statistics",
          },
        },
        403,
      );
    }

    const today = getTodayDateString();
    const start14 = shiftDateString(today, -13);

    const [statusRows, totalGroupsRows, unverifiedRows, totalStudentsRows] =
      await Promise.all([
        db
          .select({ status: groups.status, value: count() })
          .from(groups)
          .groupBy(groups.status),
        db.select({ value: count() }).from(groups),
        db
          .select({ value: count() })
          .from(offices)
          .where(eq(offices.is_verified, false)),
        db
          .select({ value: count() })
          .from(users)
          .where(eq(users.role, "student")),
      ]);

    const groupsByStatus = {
      requesting: 0,
      applying: 0,
      accept: 0,
      ended: 0,
    };
    for (const row of statusRows) {
      if (row.status in groupsByStatus) groupsByStatus[row.status] = row.value;
    }

    const acceptedGroupRows = await db
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.status, "accept"));
    const acceptedGroupIds = acceptedGroupRows.map((g) => g.id);

    let studentsInAcceptGroups = 0;
    if (acceptedGroupIds.length > 0) {
      const [row] = await db
        .select({ value: count() })
        .from(users)
        .where(inArray(users.group_id, acceptedGroupIds));
      studentsInAcceptGroups = row?.value ?? 0;
    }

    const [presentTodayRows, last14Rows] = await Promise.all([
      db
        .select({ value: count() })
        .from(attendances)
        .where(
          and(eq(attendances.date, today), eq(attendances.status, "present")),
        ),
      db
        .select({
          date: attendances.date,
          status: attendances.status,
          value: count(),
        })
        .from(attendances)
        .where(gte(attendances.date, start14))
        .groupBy(attendances.date, attendances.status)
        .orderBy(attendances.date),
    ]);

    const byDate = new Map();
    for (let i = 0; i < 14; i++) {
      const date = shiftDateString(start14, i);
      byDate.set(date, { date, present: 0, sick: 0, permission: 0, total: 0 });
    }
    for (const row of last14Rows) {
      const entry = byDate.get(row.date);
      if (!entry) continue;
      if (row.status in entry) entry[row.status] = row.value;
      entry.total += row.value;
    }

    return c.json({
      data: {
        business_date: today,
        groups_by_status: groupsByStatus,
        total_groups: totalGroupsRows[0]?.value ?? 0,
        active_groups: groupsByStatus.accept,
        requesting_groups: groupsByStatus.requesting,
        total_students: totalStudentsRows[0]?.value ?? 0,
        students_in_accept_groups: studentsInAcceptGroups,
        present_today: presentTodayRows[0]?.value ?? 0,
        expected_today: studentsInAcceptGroups,
        unverified_offices: unverifiedRows[0]?.value ?? 0,
        attendances_last_14_days: [...byDate.values()],
      },
    });
  } catch (err) {
    console.error("getDashboardStats error:", err);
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
