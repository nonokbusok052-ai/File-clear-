import { Router } from "express";
import { db, emailLogsTable, emailClickLogsTable, emailOpenLogsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { logger } from "../lib/logger";
import { emitNewOpen } from "../lib/notificationBus";

const router = Router();

// 1x1 transparent GIF
const PIXEL = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

// Tracking pixel — email open
// Logika dua tahap:
//   Akses ke-1 → simpan sebagai scan robot (botScanAt), TIDAK hitung sebagai open
//   Akses ke-2+ → pasti manusia asli → hitung sebagai open, munculkan notifikasi
router.get("/track/:trackingId.gif", async (req, res) => {
  const { trackingId } = req.params;

  res.setHeader("Content-Type", "image/gif");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.end(PIXEL);

  const userAgent = req.headers["user-agent"] || "";
  const ip = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim()
    || req.socket.remoteAddress
    || "";

  try {
    const rows = await db
      .select({
        id: emailLogsTable.id,
        openCount: emailLogsTable.openCount,
        openedAt: emailLogsTable.openedAt,
        botScanAt: emailLogsTable.botScanAt,
      })
      .from(emailLogsTable)
      .where(eq(emailLogsTable.trackingId, trackingId))
      .limit(1);

    if (rows.length === 0) return;

    const row = rows[0];
    const now = new Date();

    // Belum pernah diakses sama sekali → ini akses PERTAMA (robot scan)
    // Simpan waktu scan robot, jangan hitung sebagai open
    if (!row.botScanAt && row.openCount === 0) {
      await db
        .update(emailLogsTable)
        .set({ botScanAt: now })
        .where(eq(emailLogsTable.trackingId, trackingId));

      logger.info({ trackingId, userAgent }, "Pixel akses ke-1 → disimpan sebagai scan robot, belum notifikasi");
      return;
    }

    // Sudah ada botScanAt tapi openCount masih 0 → ini akses KEDUA (manusia asli)
    if (row.botScanAt && row.openCount === 0) {
      // Ambil data lengkap untuk notifikasi
      const fullRows = await db
        .select({
          id: emailLogsTable.id,
          to: emailLogsTable.to,
          subject: emailLogsTable.subject,
          sentAt: emailLogsTable.sentAt,
          clickCount: emailLogsTable.clickCount,
        })
        .from(emailLogsTable)
        .where(eq(emailLogsTable.trackingId, trackingId))
        .limit(1);

      await db
        .update(emailLogsTable)
        .set({
          openCount: sql`${emailLogsTable.openCount} + 1`,
          openedAt: now,
          seenByAdmin: false,
        })
        .where(eq(emailLogsTable.trackingId, trackingId));

      // Simpan log open dengan IP dan user agent
      await db.insert(emailOpenLogsTable).values({
        trackingId,
        ip,
        userAgent,
      });

      // Kirim notifikasi real-time ke semua browser yang terhubung
      if (fullRows.length > 0) {
        const r = fullRows[0];
        emitNewOpen({
          id: r.id,
          to: r.to,
          subject: r.subject,
          openedAt: now.toISOString(),
          openCount: 1,
          clickCount: r.clickCount,
          sentAt: r.sentAt.toISOString(),
        });
      }

      logger.info({ trackingId, userAgent, ip }, "Pixel akses ke-2 → dihitung sebagai open manusia, notifikasi real-time dikirim");
      return;
    }

    // openCount sudah > 0 (sudah pernah open sebelumnya) → hitung open berikutnya
    // tapi deduplikasi: abaikan jika dalam 60 detik terakhir
    const lastOpen = row.openedAt ? new Date(row.openedAt).getTime() : 0;
    const secondsSinceLast = (Date.now() - lastOpen) / 1000;
    if (secondsSinceLast < 60) {
      logger.info({ trackingId, secondsSinceLast }, "Pixel duplikat diabaikan (dalam 60 detik)");
      return;
    }

    await db
      .update(emailLogsTable)
      .set({
        openCount: sql`${emailLogsTable.openCount} + 1`,
        seenByAdmin: false,
      })
      .where(eq(emailLogsTable.trackingId, trackingId));

    // Simpan log open tambahan dengan IP dan user agent
    await db.insert(emailOpenLogsTable).values({
      trackingId,
      ip,
      userAgent,
    });

    logger.info({ trackingId, userAgent, ip }, "Pixel open tambahan dicatat");
  } catch (err) {
    logger.error({ err }, "Failed to record email open");
  }
});

// Link click tracking — redirect ke URL asli
router.get("/track-click/:trackingId", async (req, res) => {
  const { trackingId } = req.params;
  const originalUrl = req.query["url"] as string | undefined;

  if (!originalUrl) {
    res.status(400).send("Missing url parameter");
    return;
  }

  res.redirect(302, originalUrl);

  try {
    const ip = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim()
      || req.socket.remoteAddress
      || "";
    const userAgent = req.headers["user-agent"] || "";

    await db.insert(emailClickLogsTable).values({
      trackingId,
      originalUrl,
      userAgent,
      ip,
    });

    const rows = await db
      .select({ id: emailLogsTable.id, openCount: emailLogsTable.openCount })
      .from(emailLogsTable)
      .where(eq(emailLogsTable.trackingId, trackingId))
      .limit(1);

    if (rows.length > 0) {
      const isFirstOpen = rows[0].openCount === 0;
      await db
        .update(emailLogsTable)
        .set({
          clickCount: sql`${emailLogsTable.clickCount} + 1`,
          openCount: isFirstOpen ? sql`${emailLogsTable.openCount} + 1` : emailLogsTable.openCount,
          openedAt: isFirstOpen ? new Date() : undefined,
          seenByAdmin: false,
        })
        .where(eq(emailLogsTable.trackingId, trackingId));
    }

    logger.info({ trackingId, originalUrl }, "Email link diklik");
  } catch (err) {
    logger.error({ err }, "Failed to record email click");
  }
});

export default router;
