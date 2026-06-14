import { Router, Response } from "express";
import { db } from "../db/index.js";
import { projectCostCodes, projects, notifications, varianceAlerts } from "../db/schema.js";
import { eq, and, desc, sql } from "drizzle-orm";
import { authRequired, type AuthRequest } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";
import { z } from "zod";

const router = Router();

// ─── GET /api/projects/:id/variance-report ───────────────
// Returns variance data: codes over threshold, amber/red alerts, trend analysis

router.get(
  "/:id/variance-report",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "project_manager", "finance_director"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);

      // Verify project
      const [project] = await db
        .select()
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.companyId, companyId)));

      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }

      // Get all cost codes
      const codes = await db
        .select()
        .from(projectCostCodes)
        .where(eq(projectCostCodes.projectId, projectId))
        .orderBy(projectCostCodes.sortOrder);

      // Analyze each code for variance
      const varianceAnalysis = codes.map((code) => {
        const budget = Number(code.budgetAmount) || 0;
        const actual = Number(code.actualCost) || 0;
        const committed = Number(code.committedCost) || 0;
        const forecast = Number(code.forecastCost) || 0;
        const totalIncurred = actual + committed;
        const spentPct = budget > 0 ? (actual / budget) * 100 : 0;
        const committedPct = budget > 0 ? ((actual + committed) / budget) * 100 : 0;
        const forecastPct = budget > 0 ? (forecast / budget) * 100 : 0;

        let status: "on-track" | "amber" | "red" = "on-track";
        if (forecastPct >= 100) status = "red";
        else if (forecastPct >= 80) status = "amber";

        const varianceAmount = forecast - budget;
        const variancePct = budget > 0 ? (varianceAmount / budget) * 100 : 0;

        const remainingBudget = budget - actual;
        const costToComplete = Math.max(0, forecast - actual);
        const estimatedOverrun = Math.max(0, forecast - budget);

        // Determine root cause category based on patterns
        let rootCause: string = "unknown";
        if (status === "on-track") rootCause = "none";
        else if (committedPct > spentPct + 20) rootCause = "scope_creep";
        else if (variancePct > 30) rootCause = "design_change";
        else if (variancePct > 15) rootCause = "market_price";
        else rootCause = "error";

        return {
          id: code.id,
          code: code.code,
          description: code.description,
          budget,
          actualCost: actual,
          committedCost: committed,
          forecastCost: forecast,
          totalIncurred,
          spentPct: Math.round(spentPct * 10) / 10,
          committedPct: Math.round(committedPct * 10) / 10,
          forecastPct: Math.round(forecastPct * 10) / 10,
          status,
          varianceAmount: Math.round(varianceAmount * 100) / 100,
          variancePct: Math.round(variancePct * 10) / 10,
          remainingBudget: Math.max(0, Math.round(remainingBudget * 100) / 100),
          costToComplete: Math.round(costToComplete * 100) / 100,
          estimatedOverrun: Math.round(estimatedOverrun * 100) / 100,
          rootCause,
          isContingency: code.isContingency,
        };
      });

      // Summary statistics
      const redCodes = varianceAnalysis.filter((v) => v.status === "red");
      const amberCodes = varianceAnalysis.filter((v) => v.status === "amber");
      const onTrackCodes = varianceAnalysis.filter((v) => v.status === "on-track");
      const totalBudget = varianceAnalysis.reduce((s, v) => s + v.budget, 0);
      const totalActual = varianceAnalysis.reduce((s, v) => s + v.actualCost, 0);
      const totalForecast = varianceAnalysis.reduce((s, v) => s + v.forecastCost, 0);
      const totalOverrun = varianceAnalysis.reduce((s, v) => s + Math.max(0, v.estimatedOverrun), 0);

      // Root cause breakdown
      const rootCauseBreakdown = varianceAnalysis.reduce(
        (acc, v) => {
          if (v.rootCause !== "none") {
            acc[v.rootCause] = (acc[v.rootCause] || 0) + v.varianceAmount;
          }
          return acc;
        },
        {} as Record<string, number>,
      );

      // Spend velocity trend (last 12 weeks)
      const projectAgeMs = Date.now() - new Date(project.createdAt).getTime();
      const projectAgeWeeks = Math.max(1, projectAgeMs / (7 * 24 * 60 * 60 * 1000));
      const weeklyBurn = totalActual / projectAgeWeeks;
      const plannedWeeklyBurn = totalBudget / projectAgeWeeks;
      const burnRatio = plannedWeeklyBurn > 0 ? weeklyBurn / plannedWeeklyBurn : 0;

      res.json({
        summary: {
          totalCodes: varianceAnalysis.length,
          redCount: redCodes.length,
          amberCount: amberCodes.length,
          onTrackCount: onTrackCodes.length,
          totalBudget,
          totalActual,
          totalForecast,
          totalOverrun,
          overrunPct: totalBudget > 0 ? (totalOverrun / totalBudget) * 100 : 0,
          weeklyBurn: Math.round(weeklyBurn * 100) / 100,
          plannedWeeklyBurn: Math.round(plannedWeeklyBurn * 100) / 100,
          burnRatio: Math.round(burnRatio * 100) / 100,
        },
        varianceAnalysis,
        rootCauseBreakdown,
      });
    } catch (err) {
      console.error("Variance report error:", err);
      res.status(500).json({ error: "Failed to generate variance report." });
    }
  },
);

// ─── POST /api/projects/:id/variance-report/resolve ─────
// Resolve a variance alert

router.post(
  "/:id/variance-report/resolve",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const alertId = req.body.alertId;

      if (!alertId) {
        res.status(400).json({ error: "Alert ID is required." });
        return;
      }

      const [alert] = await db
        .update(varianceAlerts)
        .set({ isResolved: true, resolvedAt: new Date(), resolvedById: req.auth!.userId })
        .where(eq(varianceAlerts.id, alertId))
        .returning();

      if (!alert) {
        res.status(404).json({ error: "Alert not found." });
        return;
      }

      res.json({ alert });
    } catch (err) {
      console.error("Resolve alert error:", err);
      res.status(500).json({ error: "Failed to resolve alert." });
    }
  },
);

export default router;
