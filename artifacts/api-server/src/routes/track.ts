import { Router } from "express";
import { db, emailLogsTable, emailClickLogsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

// 1x1 transparent GIF
const PIXEL = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

// Tracking pixel — email open
router.get("/track/:trackingId.gif", async (req, res) => {
  const { trackingId } = req.params;

  res.setHeader("Content-Type", "image/gif");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.end(PIXEL);

  try {
    const rows = await db
      .select({ id: emailLogsTable.id, openCount: emailLogsTable.openCount, openedAt: emailLogsTable.openedAt })
      .from(emailLogsTable)
      .where(eq(emailLogsTable.trackingId, trackingId))
      .limit(1);

    if (rows.length > 0) {
      const row = rows[0];
      const isFirstOpen = row.openCount === 0;

      // Deduplikasi: abaikan jika sudah ada open dalam 60 detik terakhir
      // (mencegah Gmail image proxy menghitung berkali-kali sekaligus)
      const lastOpen = row.openedAt ? new Date(row.openedAt).getTime() : 0;
      const secondsSinceLast = (Date.now() - lastOpen) / 1000;
      if (!isFirstOpen && secondsSinceLast < 60) {
        logger.info({ trackingId, secondsSinceLast }, "Pixel duplicate ignored (within 60s)");
        return;
      }

      await db
        .update(emailLogsTable)
        .set({
          openCount: sql`${emailLogsTable.openCount} + 1`,
          openedAt: isFirstOpen ? new Date() : undefined,
          seenByAdmin: false,
        })
        .where(eq(emailLogsTable.trackingId, trackingId));

      logger.info({ trackingId, firstOpen: isFirstOpen }, "Email opened via pixel");
    }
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

  // Redirect segera
  res.redirect(302, originalUrl);

  // Catat klik & update email log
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

    logger.info({ trackingId, originalUrl }, "Email link clicked");
  } catch (err) {
    logger.error({ err }, "Failed to record email click");
  }
});

export default router;
