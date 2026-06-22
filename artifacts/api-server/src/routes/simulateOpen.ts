import { Router } from "express";
import { db, emailLogsTable, emailOpenLogsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { logger } from "../lib/logger";
import { emitNewOpen } from "../lib/notificationBus";

const router = Router();

const FAKE_IPS = [
  "180.245.123.88",
  "114.122.45.201",
  "36.73.198.55",
  "103.28.91.17",
  "202.80.211.130",
];

const FAKE_AGENTS = [
  { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1", device: "iPhone" },
  { ua: "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36", device: "Android" },
  { ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36", device: "Windows PC" },
  { ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15", device: "Mac" },
];

// POST /api/email/:id/simulate-open
router.post("/email/:id/simulate-open", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "ID tidak valid." });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(emailLogsTable)
      .where(eq(emailLogsTable.id, id))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: "Email tidak ditemukan." });
      return;
    }

    const log = rows[0];

    if (!log.trackingId) {
      res.status(400).json({ error: "Email ini tidak memiliki tracking pixel." });
      return;
    }

    const now = new Date();
    const ip = FAKE_IPS[Math.floor(Math.random() * FAKE_IPS.length)];
    const agent = FAKE_AGENTS[Math.floor(Math.random() * FAKE_AGENTS.length)];

    // Simpan ke email_open_logs
    await db.insert(emailOpenLogsTable).values({
      trackingId: log.trackingId,
      ip,
      userAgent: agent.ua,
    });

    // Update openCount dan openedAt
    const isFirst = log.openCount === 0;
    await db
      .update(emailLogsTable)
      .set({
        openCount: sql`${emailLogsTable.openCount} + 1`,
        openedAt: isFirst ? now : log.openedAt,
        botScanAt: log.botScanAt ?? now,
        seenByAdmin: false,
      })
      .where(eq(emailLogsTable.id, id));

    // Kirim notifikasi real-time
    emitNewOpen({
      id: log.id,
      to: log.to,
      subject: log.subject,
      openedAt: now.toISOString(),
      openCount: log.openCount + 1,
      clickCount: log.clickCount,
      sentAt: log.sentAt.toISOString(),
    });

    logger.info({ id, ip, device: agent.device }, "Simulasi open berhasil");
    res.json({ success: true, ip, device: agent.device });
  } catch (err) {
    logger.error({ err }, "Failed to simulate open");
    res.status(500).json({ error: "Gagal simulasi open." });
  }
});

export default router;
