import { Router } from "express";
import { db, emailLogsTable, emailClickLogsTable, emailOpenLogsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

// GET /api/email/:id/detail — detail tracking lengkap satu email
router.get("/email/:id/detail", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "ID tidak valid." });
    return;
  }

  try {
    const logs = await db
      .select()
      .from(emailLogsTable)
      .where(eq(emailLogsTable.id, id))
      .limit(1);

    if (logs.length === 0) {
      res.status(404).json({ error: "Email tidak ditemukan." });
      return;
    }

    const log = logs[0];

    // Ambil riwayat klik jika ada trackingId
    const clicks = log.trackingId
      ? await db
          .select()
          .from(emailClickLogsTable)
          .where(eq(emailClickLogsTable.trackingId, log.trackingId))
          .orderBy(desc(emailClickLogsTable.clickedAt))
          .limit(100)
      : [];

    // Ambil riwayat open dengan IP & perangkat
    const opens = log.trackingId
      ? await db
          .select()
          .from(emailOpenLogsTable)
          .where(eq(emailOpenLogsTable.trackingId, log.trackingId))
          .orderBy(desc(emailOpenLogsTable.openedAt))
          .limit(100)
      : [];

    res.json({
      id: log.id,
      to: log.to,
      subject: log.subject,
      status: log.status,
      error: log.error ?? null,
      sentAt: log.sentAt.toISOString(),
      smtpHost: log.smtpHost,
      senderName: log.senderName ?? null,
      trackingId: log.trackingId ?? null,
      openedAt: log.openedAt ? log.openedAt.toISOString() : null,
      openCount: log.openCount,
      clickCount: log.clickCount,
      seenByAdmin: log.seenByAdmin,
      opens: opens.map((o) => ({
        id: o.id,
        openedAt: o.openedAt.toISOString(),
        ip: o.ip ?? null,
        userAgent: o.userAgent ?? null,
      })),
      clicks: clicks.map((c) => ({
        id: c.id,
        originalUrl: c.originalUrl,
        clickedAt: c.clickedAt.toISOString(),
        userAgent: c.userAgent ?? null,
        ip: c.ip ?? null,
      })),
    });
  } catch (err) {
    logger.error({ err }, "Failed to fetch email detail");
    res.status(500).json({ error: "Gagal mengambil detail email." });
  }
});

export default router;
