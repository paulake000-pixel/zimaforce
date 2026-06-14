import { Router, Response } from "express";
import { db } from "../db/index.js";
import { projects, projectMilestones } from "../db/schema.js";
import { eq, and, desc } from "drizzle-orm";
import { authRequired, type AuthRequest } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();

// ─── GET /api/projects/:id/evm ───────────────────────────
// Returns EVM data: PV, EV, AC, SPI, CPI, S-curve points

router.get(
  "/:id/evm",
  authRequired,
  requireRole("company_admin", "finance_director", "quantity_surveyor", "project_manager"),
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

      const contractValue = Number(project.contractValue) || 0;
      const budgetTotal = Number(project.budgetTotal) || 0;
      const actualCost = Number(project.actualCost) || 0;

      // Get milestones for EVM calculation
      const milestones = await db
        .select()
        .from(projectMilestones)
        .where(eq(projectMilestones.projectId, projectId))
        .orderBy(projectMilestones.sortOrder);

      // Calculate Planned Value (PV) based on milestone weights and progress
      const totalWeight = milestones.reduce((s, m) => s + (Number(m.weight) || 0), 0) || 1;
      const plannedValue = milestones
        .filter((m) => new Date(m.plannedEndDate) <= new Date())
        .reduce((s, m) => s + (budgetTotal * (Number(m.weight) || 0)) / totalWeight, 0);

      // Calculate Earned Value (EV) based on actual milestone progress
      const earnedValue = milestones.reduce(
        (s, m) => s + (budgetTotal * (Number(m.weight) || 0) * (Number(m.progress) || 0)) / (totalWeight * 100),
        0,
      );

      // SPI = EV / PV
      const schedulePerformanceIndex = plannedValue > 0 ? earnedValue / plannedValue : 1;

      // CPI = EV / AC
      const costPerformanceIndex = actualCost > 0 ? earnedValue / actualCost : 1;

      // Estimate at Completion (EAC) = BAC / CPI
      const estimateAtCompletion = costPerformanceIndex > 0 ? budgetTotal / costPerformanceIndex : budgetTotal;

      // Estimate to Complete (ETC) = EAC - AC
      const estimateToComplete = Math.max(0, estimateAtCompletion - actualCost);

      // Variance at Completion (VAC) = BAC - EAC
      const varianceAtCompletion = budgetTotal - estimateAtCompletion;

      // Generate S-curve data points (monthly from project start to completion)
      const startDate = new Date(project.startDate);
      const completionDate = new Date(project.completionDate);
      const totalMonths = Math.max(
        1,
        (completionDate.getFullYear() - startDate.getFullYear()) * 12 +
          (completionDate.getMonth() - startDate.getMonth()),
      );
      const elapsedMonths = Math.max(
        0,
        (new Date().getFullYear() - startDate.getFullYear()) * 12 +
          (new Date().getMonth() - startDate.getMonth()),
      );

      const sCurveData = [];
      for (let m = 0; m <= totalMonths; m++) {
        const monthDate = new Date(startDate);
        monthDate.setMonth(monthDate.getMonth() + m);
        const progress = m / totalMonths;

        // Planned curve (S-curve: early slow, middle fast, late slow)
        const plannedPct = 1 / (1 + Math.exp(-10 * (progress - 0.5)));
        const plannedVal = budgetTotal * plannedPct;

        // Actual curve
        const actualVal = m <= elapsedMonths ? actualCost * Math.min(1, m / Math.max(1, elapsedMonths)) : null;

        // Earned curve
        const earnedVal = m <= elapsedMonths ? earnedValue * Math.min(1, m / Math.max(1, elapsedMonths)) : null;

        sCurveData.push({
          month: m,
          date: monthDate.toISOString().split("T")[0],
          plannedValue: Math.round(plannedVal * 100) / 100,
          earnedValue: earnedVal !== null ? Math.round(earnedVal * 100) / 100 : null,
          actualCost: actualVal !== null ? Math.round(actualVal * 100) / 100 : null,
        });
      }

      // Milestone tracking
      const milestoneTracking = milestones.map((m) => ({
        id: m.id,
        name: m.name,
        plannedEndDate: m.plannedEndDate,
        actualEndDate: m.actualEndDate,
        progress: Number(m.progress) || 0,
        weight: Number(m.weight) || 0,
        status: m.status,
        isDelayed: m.status === "delayed" || (m.actualEndDate && new Date(m.actualEndDate) > new Date(m.plannedEndDate)),
        delayDays: m.actualEndDate
          ? Math.max(0, Math.floor((new Date(m.actualEndDate).getTime() - new Date(m.plannedEndDate).getTime()) / (24 * 60 * 60 * 1000)))
          : new Date() > new Date(m.plannedEndDate) && m.status !== "completed"
            ? Math.max(0, Math.floor((Date.now() - new Date(m.plannedEndDate).getTime()) / (24 * 60 * 60 * 1000)))
            : 0,
      }));

      res.json({
        evm: {
          plannedValue: Math.round(plannedValue * 100) / 100,
          earnedValue: Math.round(earnedValue * 100) / 100,
          actualCost,
          budgetAtCompletion: budgetTotal,
          schedulePerformanceIndex: Math.round(schedulePerformanceIndex * 1000) / 1000,
          costPerformanceIndex: Math.round(costPerformanceIndex * 1000) / 1000,
          estimateAtCompletion: Math.round(estimateAtCompletion * 100) / 100,
          estimateToComplete: Math.round(estimateToComplete * 100) / 100,
          varianceAtCompletion: Math.round(varianceAtCompletion * 100) / 100,
          scheduleVariance: Math.round((earnedValue - plannedValue) * 100) / 100,
          costVariance: Math.round((earnedValue - actualCost) * 100) / 100,
        },
        sCurve: sCurveData,
        milestoneTracking,
        projectInfo: {
          startDate: project.startDate,
          completionDate: project.completionDate,
          totalMonths,
          elapsedMonths,
          pctComplete: totalMonths > 0 ? Math.round((elapsedMonths / totalMonths) * 100) : 0,
          contractValue,
        },
      });
    } catch (err) {
      console.error("EVM error:", err);
      res.status(500).json({ error: "Failed to calculate EVM data." });
    }
  },
);

export default router;
