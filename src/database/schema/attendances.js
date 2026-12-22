import { relations } from "drizzle-orm";
import {
  date,
  doublePrecision,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { primaryId } from "./helpers.js";
import { users } from "./users.js";

export const attendanceStatusEnum = pgEnum("attendance_status", [
  "present", // Hadir (foto selfie + GPS)
  "sick", // Sakit (keterangan > 30 char + bukti opsional)
  "permission", // Izin (keterangan > 30 char + bukti opsional)
]);

export const attendances = pgTable(
  "attendances",
  {
    id: primaryId(), // Attendance ID (UUID v7)
    user_id: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }), // Siswa yang absen
    date: date("date").notNull(), // Tanggal absensi (YYYY-MM-DD)
    end_date: date("end_date"), // Tanggal akhir jika izin multi-day (opsional, maks 40 hari)
    status: attendanceStatusEnum("status").notNull().default("present"), // Hadir / Sakit / Izin
    notes: text("notes"), // Keterangan sakit atau izin
    file_key: text("file_key"), // Path file bukti (foto/video selfie attendance atau bukti absence)
    image_key: text("image_key"), // Deprecated: alias file_key
    document_key: text("document_key"), // Deprecated: alias file_key
    latitude: doublePrecision("latitude"), // Koordinat GPS latitude saat absen (hanya attendance)
    longitude: doublePrecision("longitude"), // Koordinat GPS longitude saat absen (hanya attendance)
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("attendances_user_date_idx").on(table.user_id, table.date),
    index("attendances_date_idx").on(table.date),
    index("attendances_status_idx").on(table.status),
    index("attendances_user_id_idx").on(table.user_id),
  ],
);

export const attendancesRelations = relations(attendances, ({ one }) => ({
  user: one(users, {
    fields: [attendances.user_id],
    references: [users.id],
  }),
}));
