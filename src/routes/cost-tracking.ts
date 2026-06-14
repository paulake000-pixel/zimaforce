import { Router, Response } from "express";
import { db } from "../db/index.js";
import { projectCostCodes, projects, costCodeUpdates } from "../db/schema.js";
import { eq, and, desc } from "drizzle-orm";
import { authRequired, type AuthRequest } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";
import { z } from "zod";

const router = Router();

// ─── Validation ───────────────────────────────────────────

const costToCompleteSchema = z.object({
  costCodeId: z.string().min(1),
  newForecast: z.string().min(1),
  newCostToComplete: z.string().min(1),
  reason: z.string().optional().default(""),
});

// ─── GET /api/projects/:id/cost-tracking ─────────────────
// Returns all cost codes with committed/actual/forecast + spend velocity

router.get(
  "/:id/cost-tracking",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "project_manager", "finance_director"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);

      // Verify project belongs to company
      const [project] = await db
        .select({ id: projects.id, name: projects.name, createdAt: projects.createdAt })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.companyId, companyId)));

      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }

      // Get all cost codes with their current figures
      const codes = await db
        .select()
        .from(projectCostCodes)
        .where(eq(projectCostCodes.projectId, projectId))
        .orderBy(projectCostCodes.sortOrder);

      // Calculate spend velocity (weeks since project start, cost per week)
      const projectAgeMs = Date.now() - new Date(project.createdAt).getTime();
      const projectAgeWeeks = Math.max(1, projectAgeMs / (7 * 24 * 60 * 60 * 1000));

      const codesWithVelocity = codes.map((code) => {
        const budget = Number(code.budgetAmount) || 0;
        const actual = Number(code.actualCost) || 0;
        const committed = Number(code.committedCost) || 0;
        const forecast = Number(code.forecastCost) || 0;
        const spentPct = budget > 0 ? (actual / budget) * 100 : 0;
        const forecastPct = budget > 0 ? (forecast / budget) * 100 : 0;
        const weeklyBurn = projectAgeWeeks > 0 ? actual / projectAgeWeeks : 0;
        const remainingBudget = Math.max(0, budget - actual);
        const weeksRemaining = weeklyBurn > 0 ? remainingBudget / weeklyBurn : 0;
        const isOverBudget = forecast > budget && budget > 0;
        const isAmber = !isOverBudget && forecastPct > 80 && budget > 0;
        const varianceAmount = forecast - budget;
        const costToComplete = Math.max(0, forecast - actual);

        return {
          ...code,
          spentPct: Math.round(spentPct * 10) / 10,
          forecastPct: Math.round(forecastPct * 10) / 10,
          weeklyBurn: Math.round(weeklyBurn * 100) / 100,
          weeksRemaining: Math.round(weeksRemaining * 10) / 10,
          isOverBudget,
          isAmber,
          varianceAmount: Math.round(varianceAmount * 100) / 100,
          costToComplete: Math.round(costToComplete * 100) / 100,
          budget,
          actualCost: actual,
          committedCost: committed,
          forecastCost: forecast,
        };
      });

      // Get latest updates for each cost code
      const updates = await db
        .select()
        .from(costCodeUpdates)
        .where(eq(costCodeUpdates.projectId, projectId))
        .orderBy(desc(costCodeUpdates.createdAt))
        .limit(50);

      res.json({
        costCodes: codesWithVelocity,
        updates,
        projectAgeWeeks: Math.round(projectAgeWeeks * 10) / 10,
      });
    } catch (err) {
      console.error("Cost tracking error:", err);
      res.status(500).json({ error: "Failed to fetch cost tracking data." });
    }
  },
);

// ─── POST /api/projects/:id/cost-tracking/cost-to-complete ─
// QS enters revised cost-to-complete estimate

router.post(
  "/:id/cost-tracking/cost-to-complete",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);

      const parsed = costToCompleteSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Validation failed.",
          errors: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
        });
        return;
      }

      const { costCodeId, newForecast, newCostToComplete, reason } = parsed.data;

      // Get current cost code
      const [code] = await db
        .select()
        .from(projectCostCodes)
        .where(and(eq(projectCostCodes.id, costCodeId), eq(projectCostCodes.projectId, projectId)));

      if (!code) {
        res.status(404).json({ error: "Cost code not found." });
        return;
      }

      const previousForecast = code.forecastCost;
      const previousCostToComplete = String(Math.max(0, Number(code.forecastCost) - Number(code.actualCost)));

      // Record the update
      const [update] = await db
        .insert(costCodeUpdates)
        .values({
          costCodeId,
          projectId,
          previousForecast,
          newForecast,
          previousCostToComplete,
          newCostToComplete,
          reason,
          updatedById: req.auth!.userId,
        })
        .returning();

      // Update the cost code's forecast
      await db
        .update(projectCostCodes)
        .set({ forecastCost: newForecast })
        .where(eq(projectCostCodes.id, costCodeId));

      // Recalculate project-level totals
      const allCodes = await db
        .select()
        .from(projectCostCodes)
        .where(eq(projectCostCodes.projectId, projectId));

      const totalForecast = allCodes.reduce((s, c) => s + (Number(c.forecastCost) || 0), 0);
      const totalActual = allCodes.reduce((s, c) => s + (Number(c.actualCost) || 0), 0);
      const totalCommitted = allCodes.reduce((s, c) => s + (Number(c.committedCost) || 0), 0);

      await db
        .update(projects)
        .set({
          forecastCost: String(totalForecast),
          actualCost: String(totalActual),
          committedCost: String(totalCommitted),
        })
        .where(eq(projects.id, projectId));

      res.json({ update, totalForecast, totalActual, totalCommitted });
    } catch (err) {
      console.error("Cost-to-complete error:", err);
      res.status(500).json({ error: "Failed to update cost-to-complete." });
    }
  },
);

export default router;
