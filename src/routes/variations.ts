import { Router, Response } from "express";
import { db } from "../db/index.js";
import { variationOrders } from "../db/schema.js";
import { eq, and, desc } from "drizzle-orm";
import { authRequired, type AuthRequest } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";
import { z } from "zod";

const router = Router();

const voSchema = z.object({
  awardId: z.string().min(1),
  subcontractorId: z.string().min(1),
  projectId: z.string().min(1),
  title: z.string().min(1, "Title is required."),
  description: z.string().optional().default(""),
  reason: z.string().optional().default(""),
  submittedValue: z.string().optional().default("0"),
  supportingDrawings: z.string().optional().default(""),
  rateBuildUp: z.string().optional().default(""),
});

// GET /api/variations
router.get(
  "/",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "project_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = req.query.projectId as string;
      const awardId = req.query.awardId as string;

      const rows = await db
        .select()
        .from(variationOrders)
        .where(
          and(
            eq(variationOrders.companyId, companyId),
            ...(projectId ? [eq(variationOrders.projectId, projectId)] : []),
            ...(awardId ? [eq(variationOrders.awardId, awardId)] : []),
          ),
        )
        .orderBy(desc(variationOrders.createdAt));

      res.json({ variations: rows });
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch variations." });
    }
  },
);

// POST /api/variations
router.post(
  "/",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const parsed = voSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Validation failed.", errors: parsed.error.issues });
        return;
      }

      const [vo] = await db.insert(variationOrders).values({ ...parsed.data, companyId }).returning();
      res.status(201).json({ variation: vo });
    } catch (err) {
      res.status(500).json({ error: "Failed to create variation." });
    }
  },
);

// PATCH /api/variations/:id — Update status (agree, dispute, review)
router.patch(
  "/:id",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const id = String(req.params.id);
      const updates: Record<string, any> = { ...req.body, updatedAt: new Date() };

      const [vo] = await db
        .update(variationOrders)
        .set(updates)
        .where(and(eq(variationOrders.id, id), eq(variationOrders.companyId, companyId)))
        .returning();

      if (!vo) { res.status(404).json({ error: "Variation not found." }); return; }
      res.json({ variation: vo });
    } catch (err) {
      res.status(500).json({ error: "Failed to update variation." });
    }
  },
);

export default router;
