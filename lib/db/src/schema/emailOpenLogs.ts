import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const emailOpenLogsTable = pgTable("email_open_logs", {
  id: serial("id").primaryKey(),
  trackingId: text("tracking_id").notNull(),
  openedAt: timestamp("opened_at").notNull().defaultNow(),
  ip: text("ip"),
  userAgent: text("user_agent"),
});

export type EmailOpenLog = typeof emailOpenLogsTable.$inferSelect;
