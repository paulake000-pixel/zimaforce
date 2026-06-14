import { Router, Response } from "express";
import { db } from "../db/index.js";
import { projectMilestones, projects } from "../db/schema.js";
import { eq, and, desc } from "drizzle-orm";
import { authRequired, type AuthRequest } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";
import { z } from "zod";

const router = Router();

// ─── Validation ───────────────────────────────────────────

const milestoneSchema = z.object({
  name: z.string().min(1, "Milestone name is required.").max(255),
  description: z.string().optional().default(""),
  plannedStartDate: z.string().min(1, "Start date is required."),
  plannedEndDate: z.string().min(1, "End date is required."),
  weight: z.string().optional().default("0"),
  sortOrder: z.string().optional().default("0"),
});

const milestoneUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  plannedStartDate: z.string().optional(),
  plannedEndDate: z.string().optional(),
  actualStartDate: z.string().nullable().optional(),
  actualEndDate: z.string().nullable().optional(),
  progress: z.string().optional(),
  weight: z.string().optional(),
  status: z.enum(["not-started", "in-progress", "completed", "delayed"]).optional(),
  sortOrder: z.string().optional(),
});

// ─── GET /api/projects/:id/milestones ─────────────────────
// Returns all milestones for Gantt chart

router.get(
  "/:id/milestones",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "project_manager", "site_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);

      const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.companyId, companyId)));

      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }

      const milestones = await db
        .select()
        .from(projectMilestones)
        .where(eq(projectMilestones.projectId, projectId))
        .orderBy(projectMilestones.sortOrder);

      res.json({ milestones });
    } catch (err) {
      console.error("List milestones error:", err);
      res.status(500).json({ error: "Failed to fetch milestones." });
    }
  },
);

// ─── POST /api/projects/:id/milestones ───────────────────
// Create a new milestone

router.post(
  "/:id/milestones",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "project_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);

      const parsed = milestoneSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Validation failed.",
          errors: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
        });
        return;
      }

      const data = parsed.data;

      // Auto-assign sort order
      const existing = await db
        .select({ id: projectMilestones.id })
        .from(projectMilestones)
        .where(eq(projectMilestones.projectId, projectId));

      const sortOrder = data.sortOrder || String(existing.length + 1);

      const [milestone] = await db
        .insert(projectMilestones)
        .values({
          projectId,
          name: data.name,
          description: data.description,
          plannedStartDate: new Date(data.plannedStartDate),
          plannedEndDate: new Date(data.plannedEndDate),
          weight: data.weight,
          sortOrder,
        })
        .returning();

      res.status(201).json({ milestone });
    } catch (err) {
      console.error("Create milestone error:", err);
      res.status(500).json({ error: "Failed to create milestone." });
    }
  },
);

// ─── PATCH /api/projects/:id/milestones/:milestoneId ─────
// Update a milestone (progress, dates, status)

router.patch(
  "/:id/milestones/:milestoneId",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "project_manager", "site_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);
      const milestoneId = String(req.params.milestoneId);

      const parsed = milestoneUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Validation failed.",
          errors: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
        });
        return;
      }

      const updates: Record<string, unknown> = {};
      const data = parsed.data;

      if (data.name !== undefined) updates.name = data.name;
      if (data.description !== undefined) updates.description = data.description;
      if (data.plannedStartDate !== undefined) updates.plannedStartDate = new Date(data.plannedStartDate);
      if (data.plannedEndDate !== undefined) updates.plannedEndDate = new Date(data.plannedEndDate);
      if (data.actualStartDate !== undefined) updates.actualStartDate = data.actualStartDate ? new Date(data.actualStartDate) : null;
      if (data.actualEndDate !== undefined) updates.actualEndDate = data.actualEndDate ? new Date(data.actualEndDate) : null;
      if (data.progress !== undefined) updates.progress = data.progress;
      if (data.weight !== undefined) updates.weight = data.weight;
      if (data.status !== undefined) updates.status = data.status;
      if (data.sortOrder !== undefined) updates.sortOrder = data.sortOrder;
      updates.updatedAt = new Date();

      const [milestone] = await db
        .update(projectMilestones)
        .set(updates)
        .where(
          and(
            eq(projectMilestones.id, milestoneId),
            eq(projectMilestones.projectId, projectId),
          ),
        )
        .returning();

      if (!milestone) {
        res.status(404).json({ error: "Milestone not found." });
        return;
      }

      res.json({ milestone });
    } catch (err) {
      console.error("Update milestone error:", err);
      res.status(500).json({ error: "Failed to update milestone." });
    }
  },
);

// ─── DELETE /api/projects/:id/milestones/:milestoneId ────

router.delete(
  "/:id/milestones/:milestoneId",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);
      const milestoneId = String(req.params.milestoneId);

      const [deleted] = await db
        .delete(projectMilestones)
        .where(
          and(
            eq(projectMilestones.id, milestoneId),
            eq(projectMilestones.projectId, projectId),
          ),
        )
        .returning({ id: projectMilestones.id, name: projectMilestones.name });

      if (!deleted) {
        res.status(404).json({ error: "Milestone not found." });
        return;
      }

      res.json({ message: `Milestone \"${deleted.name}\" deleted.` });
    } catch (err) {
      console.error("Delete milestone error:", err);
      res.status(500).json({ error: "Failed to delete milestone." });
    }
  },
);

export default router;
