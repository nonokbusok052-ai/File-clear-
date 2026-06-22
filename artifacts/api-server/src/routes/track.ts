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

// User-agent yang dikenal sebagai bot/proxy email — jangan dihitung sebagai open
const BOT_UA_PATTERNS = [
  /googleimageproxy/i,
  /googlebot/i,
  /google image proxy/i,
  /yahoo.*mail/i,
  /yahoo\.fetch/i,
  /outbound\.mailchimp/i,
  /preview\.mail\./i,
  /mail\.ru/i,
  /Apple-Mail/i,
  /icloud.*mail/i,
  /Microsoft.*Exchange/i,
  /outlook\.com/i,
  /Barracuda/i,
  /SpamAssassin/i,
  /Proofpoint/i,
  /Mimecast/i,
  /java\/[0-9]/i,
  /python-requests/i,
  /curl\//i,
  /wget\//i,
];

function isBotUserAgent(ua: string): boolean {
  if (!ua) return false;
  return BOT_UA_PATTERNS.some((pattern) => pattern.test(ua));
}

// Tracking pixel — email open
router.get("/track/:trackingId.gif", async (req, res) => {
  const { trackingId } = req.params;

  res.setHeader("Content-Type", "image/gif");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.end(PIXEL);

  const userAgent = req.headers["user-agent"] || "";

  // Abaikan bot/proxy email yang dikenal
  if (isBotUserAgent(userAgent)) {
    logger.info({ trackingId, userAgent }, "Pixel ignored — bot/proxy user-agent");
    return;
  }

  try {
    const rows = await db
      .select({
        id: emailLogsTable.id,
        openCount: emailLogsTable.openCount,
        openedAt: emailLogsTable.openedAt,
        sentAt: emailLogsTable.sentAt,
      })
      .from(emailLogsTable)
      .where(eq(emailLogsTable.trackingId, trackingId))
      .limit(1);

    if (rows.length === 0) return;

    const row = rows[0];
    const isFirstOpen = row.openCount === 0;
    const now = Date.now();

    // Abaikan jika email baru saja dikirim (< 60 detik) — kemungkinan besar
    // ini adalah mail server atau spam scanner yang sedang memvalidasi email,
    // bukan penerima yang benar-benar membukanya
    if (isFirstOpen) {
      const secondsSinceSent = (now - new Date(row.sentAt).getTime()) / 1000;
      if (secondsSinceSent < 60) {
        logger.info({ trackingId, secondsSinceSent, userAgent }, "Pixel ignored — terlalu cepat setelah kirim (kemungkinan scanner)");
        return;
      }
    }

    // Deduplikasi: abaikan jika sudah ada open dalam 60 detik terakhir
    const lastOpen = row.openedAt ? new Date(row.openedAt).getTime() : 0;
    const secondsSinceLast = (now - lastOpen) / 1000;
    if (!isFirstOpen && secondsSinceLast < 60) {
      logger.info({ trackingId, secondsSinceLast }, "Pixel duplikat diabaikan (dalam 60 detik)");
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

    logger.info({ trackingId, firstOpen: isFirstOpen, userAgent }, "Email dibuka via pixel (terverifikasi manusia)");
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
