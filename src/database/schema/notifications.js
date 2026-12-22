import { relations } from "drizzle-orm";
import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { primaryId } from "./helpers.js";
import { users } from "./users.js";

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: primaryId(), // ID subscription
  user_id: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }), // User pemilik subscription
  endpoint: text("endpoint").notNull().unique(), // Web Push endpoint
  keys: jsonb("keys").notNull(), // { p256dh, auth }
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }),
});

export const pushSubscriptionsRelations = relations(
  pushSubscriptions,
  ({ one }) => ({
    user: one(users, {
      fields: [pushSubscriptions.user_id],
      references: [users.id],
    }),
  }),
);

export const notificationEvents = pgTable("notification_events", {
  id: primaryId(), // ID Event Outbox
  event_type: text("event_type").notNull(), // 'letter_sent', 'accepted', 'non_acceptance_deleted', 'ended'
  title: text("title").notNull(),
  message: text("message").notNull(),
  recipients: jsonb("recipients").notNull().default([]), // array of user UUIDs
  data: jsonb("data").default({}),
  status: text("status").notNull().default("pending"), // 'pending', 'delivered', 'failed'
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
  delivered_at: timestamp("delivered_at", { withTimezone: true }),
});
