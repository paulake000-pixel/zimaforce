import "dotenv/config";
import { Router, Response } from "express";
import { db } from "../db/index.js";
import { projectCostCodes, budgetVersions, projects, costCodes } from "../db/schema.js";
import { eq, and, desc } from "drizzle-orm";
import { authRequired, type AuthRequest } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";
import { z } from "zod";

const router = Router();

// ─── Validation schemas ───────────────────────────────────

const costCodeLineSchema = z.object({
  code: z.string().min(1, "Cost code is required.").max(20),
  description: z.string().min(1, "Description is required."),
  unit: z.string().optional().default("lump"),
  budgetQuantity: z.string().optional().default("0"),
  unitRate: z.string().optional().default("0"),
  budgetAmount: z.string().min(1, "Budget amount is required."),
  isContingency: z.boolean().optional().default(false),
});

const loadBudgetSchema = z.object({
  costCodes: z.array(costCodeLineSchema).min(1, "At least one cost code is required."),
  notes: z.string().optional().default(""),
});

const budgetRevisionSchema = z.object({
  costCodes: z.array(costCodeLineSchema).min(1, "At least one cost code is required."),
  notes: z.string().min(1, "Revision notes are required."),
});

// ─── GET /api/projects/:id/budget ─────────────────────────
// Fetch the latest approved budget with cost codes

router.get(
  "/:id/budget",
  authRequired,
  requireRole("company_admin", "finance_director", "quantity_surveyor", "project_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);

      // Verify project belongs to company
      const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.companyId, companyId)));

      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }

      // Get latest approved version
      const [latestVersion] = await db
        .select()
        .from(budgetVersions)
        .where(
          and(
            eq(budgetVersions.projectId, projectId),
            eq(budgetVersions.status, "approved"),
          ),
        )
        .orderBy(desc(budgetVersions.createdAt))
        .limit(1);

      if (!latestVersion) {
        res.json({ budget: null, version: null, costCodes: [] });
        return;
      }

      // Get cost codes for this version
      const codes = await db
        .select()
        .from(projectCostCodes)
        .where(eq(projectCostCodes.budgetVersionId, latestVersion.id))
        .orderBy(projectCostCodes.sortOrder);

      res.json({
        budget: latestVersion,
        version: latestVersion,
        costCodes: codes,
      });
    } catch (err) {
      console.error("Get budget error:", err);
      res.status(500).json({ error: "Failed to fetch budget." });
    }
  },
);

// ─── POST /api/projects/:id/budget/load ───────────────────
// Load the initial budget (v1) for a project

router.post(
  "/:id/budget/load",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);

      // Verify project belongs to company
      const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.companyId, companyId)));

      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }

      // Check if budget already exists
      const [existing] = await db
        .select({ id: budgetVersions.id })
        .from(budgetVersions)
        .where(
          and(
            eq(budgetVersions.projectId, projectId),
            eq(budgetVersions.isOriginal, true),
          ),
        );

      if (existing) {
        res.status(409).json({
          error: "Budget already exists for this project. Use budget revision to update.",
        });
        return;
      }

      const parsed = loadBudgetSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Validation failed.",
          errors: parsed.error.issues.map((i) => ({
            field: i.path.join("."),
            message: i.message,
          })),
        });
        return;
      }

      const { costCodes: lines, notes } = parsed.data;

      // Create budget version v1
      const [version] = await db
        .insert(budgetVersions)
        .values({
          projectId,
          version: "v1",
          status: "approved",
          isOriginal: true,
          notes,
          createdAt: new Date(),
        })
        .returning();

      // Insert cost code line items
      const insertData = lines.map((line, i) => ({
        projectId,
        budgetVersionId: version.id,
        code: line.code,
        description: line.description,
        unit: line.unit,
        budgetQuantity: line.budgetQuantity,
        unitRate: line.unitRate,
        budgetAmount: line.budgetAmount,
        committedCost: "0",
        actualCost: "0",
        forecastCost: line.budgetAmount,
        isContingency: line.isContingency,
        sortOrder: String(i + 1),
      }));

      const inserted = await db
        .insert(projectCostCodes)
        .values(insertData)
        .returning();

      // Calculate total budget amount
      const totalBudget = inserted.reduce(
        (sum, cc) => sum + (Number(cc.budgetAmount) || 0),
        0,
      );

      // Update project summary fields
      await db
        .update(projects)
        .set({
          budgetTotal: String(totalBudget),
          forecastCost: String(totalBudget),
        })
        .where(eq(projects.id, projectId));

      res.status(201).json({
        message: "Budget loaded successfully.",
        version,
        costCodes: inserted,
        totalBudget,
      });
    } catch (err) {
      console.error("Load budget error:", err);
      res.status(500).json({ error: "Failed to load budget." });
    }
  },
);

// ─── POST /api/projects/:id/budget/revision ───────────────
// Submit a budget revision (creates new version)

router.post(
  "/:id/budget/revision",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);

      // Verify project belongs to company
      const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.companyId, companyId)));

      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }

      const parsed = budgetRevisionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Validation failed.",
          errors: parsed.error.issues.map((i) => ({
            field: i.path.join("."),
            message: i.message,
          })),
        });
        return;
      }

      const { costCodes: lines, notes } = parsed.data;

      // Get current highest version number
      const [currentVersion] = await db
        .select()
        .from(budgetVersions)
        .where(eq(budgetVersions.projectId, projectId))
        .orderBy(desc(budgetVersions.createdAt))
        .limit(1);

      const nextVersionNum = currentVersion
        ? Number(currentVersion.version.replace("v", "")) + 1
        : 1;
      const nextVersion = `v${nextVersionNum}`;

      // Create new budget version as draft
      const [version] = await db
        .insert(budgetVersions)
        .values({
          projectId,
          version: nextVersion,
          status: "draft",
          isOriginal: false,
          notes,
          createdById: req.auth!.userId,
          createdAt: new Date(),
        })
        .returning();

      // Insert cost code line items
      const insertData = lines.map((line, i) => ({
        projectId,
        budgetVersionId: version.id,
        code: line.code,
        description: line.description,
        unit: line.unit,
        budgetQuantity: line.budgetQuantity,
        unitRate: line.unitRate,
        budgetAmount: line.budgetAmount,
        committedCost: "0",
        actualCost: "0",
        forecastCost: line.budgetAmount,
        isContingency: line.isContingency,
        sortOrder: String(i + 1),
      }));

      const inserted = await db
        .insert(projectCostCodes)
        .values(insertData)
        .returning();

      // Calculate totals
      const totalBudget = inserted.reduce(
        (sum, cc) => sum + (Number(cc.budgetAmount) || 0),
        0,
      );

      res.status(201).json({
        message: "Budget revision submitted for approval.",
        version,
        costCodes: inserted,
        totalBudget,
        status: "draft",
      });
    } catch (err) {
      console.error("Budget revision error:", err);
      res.status(500).json({ error: "Failed to create budget revision." });
    }
  },
);

// ─── POST /api/projects/:id/budget/revision/:revId/approve ─
// Approve a draft budget revision

router.post(
  "/:id/budget/revision/:revId/approve",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);
      const revId = String(req.params.revId);

      // Verify project belongs to company
      const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.companyId, companyId)));

      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }

      const [version] = await db
        .select()
        .from(budgetVersions)
        .where(
          and(
            eq(budgetVersions.id, revId),
            eq(budgetVersions.projectId, projectId),
          ),
        );

      if (!version) {
        res.status(404).json({ error: "Revision not found." });
        return;
      }

      if (version.status !== "draft") {
        res.status(400).json({ error: "Only draft revisions can be approved." });
        return;
      }

      // Approve the revision
      const [approved] = await db
        .update(budgetVersions)
        .set({
          status: "approved",
          approvedById: req.auth!.userId,
          approvedAt: new Date(),
        })
        .where(eq(budgetVersions.id, revId))
        .returning();

      // Update project totals
      const codes = await db
        .select()
        .from(projectCostCodes)
        .where(eq(projectCostCodes.budgetVersionId, revId));

      const totalBudget = codes.reduce(
        (sum, cc) => sum + (Number(cc.budgetAmount) || 0),
        0,
      );

      await db
        .update(projects)
        .set({
          budgetTotal: String(totalBudget),
          forecastCost: String(totalBudget),
        })
        .where(eq(projects.id, projectId));

      res.json({
        message: "Budget revision approved.",
        version: approved,
      });
    } catch (err) {
      console.error("Approve revision error:", err);
      res.status(500).json({ error: "Failed to approve revision." });
    }
  },
);

// ─── GET /api/projects/:id/budget/revisions ───────────────
// Get revision history

router.get(
  "/:id/budget/revisions",
  authRequired,
  requireRole("company_admin", "finance_director", "quantity_surveyor", "project_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = String(req.params.id);

      // Verify project belongs to company
      const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.companyId, companyId)));

      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }

      const versions = await db
        .select()
        .from(budgetVersions)
        .where(eq(budgetVersions.projectId, projectId))
        .orderBy(desc(budgetVersions.createdAt));

      res.json({ revisions: versions });
    } catch (err) {
      console.error("Get revisions error:", err);
      res.status(500).json({ error: "Failed to fetch revisions." });
    }
  },
);

// ─── GET /api/projects/cost-codes/list ────────────────────
// Get company-level cost code library (for budget loading)

router.get(
  "/cost-codes/library",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;

      const rows = await db
        .select()
        .from(costCodes)
        .where(eq(costCodes.companyId, companyId))
        .orderBy(costCodes.code);

      res.json({ library: rows });
    } catch (err) {
      console.error("List cost code library error:", err);
      res.status(500).json({ error: "Failed to fetch cost code library." });
    }
  },
);

export default router;
