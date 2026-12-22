import { relations } from "drizzle-orm";
import {
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { attendances } from "./attendances.js";
import { groups } from "./groups.js";
import { primaryId } from "./helpers.js";

export const userRoleEnum = pgEnum("user_role", [
  "student", // Siswa
  "teacher", // Guru (sekaligus admin & pendamping)
]);

export const users = pgTable(
  "users",
  {
    id: primaryId(), // User ID (UUID v7)
    username: text("username").notNull().unique(), // Username login (NIS / NIP)
    password_hash: text("password_hash").notNull(), // Hash password (argon2)
    full_name: text("full_name").notNull(), // Nama lengkap
    class_name: text("class_name"), // Kelas siswa (contoh: XII RPL 1, null untuk guru)
    nis_nip: text("nis_nip"), // Nomor Induk Siswa / NIP Guru
    role: userRoleEnum("role").notNull().default("student"), // Role pengguna
    group_id: uuid("group_id").references(() => groups.id, {
      onDelete: "set null",
    }), // Kelompok PKL aktif (khusus siswa)
    auth_id: uuid("auth_id"), // Identifier sesi autentikasi untuk validasi token & invalidasi sesi global
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("users_role_idx").on(table.role),
    index("users_group_id_idx").on(table.group_id),
    index("users_full_name_idx").on(table.full_name),
  ],
);

export const usersRelations = relations(users, ({ one, many }) => ({
  group: one(groups, {
    fields: [users.group_id],
    references: [groups.id],
    relationName: "group_members",
  }),
  led_groups: many(groups, {
    relationName: "group_leader",
  }),
  supervised_groups: many(groups, {
    relationName: "group_supervisor",
  }),
  attendances: many(attendances),
}));
