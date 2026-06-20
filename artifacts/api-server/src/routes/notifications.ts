import { Router } from "express";
import { db, emailLogsTable } from "@workspace/db";
import { eq, and, sql, desc } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

// GET /api/notifications/opens — email dibuka atau diklik, belum dilihat admin
router.get("/notifications/opens", async (_req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  try {
    const rows = await db
      .select({
        id: emailLogsTable.id,
        to: emailLogsTable.to,
        subject: emailLogsTable.subject,
        openedAt: emailLogsTable.openedAt,
        openCount: emailLogsTable.openCount,
        clickCount: emailLogsTable.clickCount,
        sentAt: emailLogsTable.sentAt,
        seenByAdmin: emailLogsTable.seenByAdmin,
      })
      .from(emailLogsTable)
      .where(
        and(
          sql`(${emailLogsTable.openCount} > 0 OR ${emailLogsTable.clickCount} > 0)`,
          eq(emailLogsTable.seenByAdmin, false)
        )
      )
      .orderBy(desc(emailLogsTable.openedAt))
      .limit(50);

    res.json({ unseen: rows.length, items: rows });
  } catch (err) {
    logger.error({ err }, "Failed to fetch notifications");
    res.status(500).json({ error: "Gagal mengambil notifikasi." });
  }
});

// POST /api/notifications/seen — tandai semua sudah dilihat
router.post("/notifications/seen", async (_req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  try {
    await db
      .update(emailLogsTable)
      .set({ seenByAdmin: true })
      .where(
        and(
          sql`(${emailLogsTable.openCount} > 0 OR ${emailLogsTable.clickCount} > 0)`,
          eq(emailLogsTable.seenByAdmin, false)
        )
      );
    res.json({ success: true });
  } catch (err) {
    logger.error({ err }, "Failed to mark notifications seen");
    res.status(500).json({ error: "Gagal update notifikasi." });
  }
});

export default router;
