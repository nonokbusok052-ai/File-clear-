import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const emailClickLogsTable = pgTable("email_click_logs", {
  id: serial("id").primaryKey(),
  trackingId: text("tracking_id").notNull(),
  originalUrl: text("original_url").notNull(),
  clickedAt: timestamp("clicked_at").notNull().defaultNow(),
  userAgent: text("user_agent"),
  ip: text("ip"),
});

export type EmailClickLog = typeof emailClickLogsTable.$inferSelect;
