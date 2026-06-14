import { Router, Response } from "express";
import { db } from "../db/index.js";
import { notifications } from "../db/schema.js";
import { eq, and, desc } from "drizzle-orm";
import { authRequired, type AuthRequest } from "../middleware/auth.js";

const router = Router();

// ─── GET /api/notifications ──────────────────────────────

router.get(
  "/",
  authRequired,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { userId, companyId, userType } = req.auth!;

      const rows = await db
        .select()
        .from(notifications)
        .where(
          and(
            eq(notifications.userId, userId),
            eq(notifications.companyId, companyId),
            eq(notifications.userType, userType),
          ),
        )
        .orderBy(desc(notifications.createdAt))
        .limit(50);

      const unreadCount = rows.filter((n) => !n.isRead).length;

      res.json({ notifications: rows, unreadCount });
    } catch (err) {
      console.error("List notifications error:", err);
      res.status(500).json({ error: "Failed to fetch notifications." });
    }
  },
);

// ─── PATCH /api/notifications/:id/read ───────────────────

router.patch(
  "/:id/read",
  authRequired,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { userId } = req.auth!;
      const notifId = String(req.params.id);

      const [updated] = await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.id, notifId), eq(notifications.userId, userId)))
        .returning();

      if (!updated) {
        res.status(404).json({ error: "Notification not found." });
        return;
      }

      res.json({ notification: updated });
    } catch (err) {
      console.error("Mark notification read error:", err);
      res.status(500).json({ error: "Failed to update notification." });
    }
  },
);

// ─── POST /api/notifications/mark-all-read ───────────────

router.post(
  "/mark-all-read",
  authRequired,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { userId, companyId, userType } = req.auth!;

      await db
        .update(notifications)
        .set({ isRead: true })
        .where(
          and(
            eq(notifications.userId, userId),
            eq(notifications.companyId, companyId),
            eq(notifications.userType, userType),
            eq(notifications.isRead, false),
          ),
        );

      res.json({ message: "All notifications marked as read." });
    } catch (err) {
      console.error("Mark all read error:", err);
      res.status(500).json({ error: "Failed to mark notifications as read." });
    }
  },
);

export default router;
