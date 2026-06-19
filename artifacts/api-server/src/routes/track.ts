import { Router } from "express";
import { db, emailLogsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

// 1x1 transparent GIF
const PIXEL = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

router.get("/track/:trackingId.gif", async (req, res) => {
  const { trackingId } = req.params;

  // Return pixel immediately — don't block on DB
  res.setHeader("Content-Type", "image/gif");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.end(PIXEL);

  // Record open asynchronously
  try {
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
          openCount: sql`${emailLogsTable.openCount} + 1`,
          openedAt: isFirstOpen ? new Date() : undefined,
          seenByAdmin: false,
        })
        .where(eq(emailLogsTable.trackingId, trackingId));

      logger.info({ trackingId, firstOpen: isFirstOpen }, "Email opened");
    }
  } catch (err) {
    logger.error({ err }, "Failed to record email open");
  }
});

export default router;
