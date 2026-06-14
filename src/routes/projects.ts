import "dotenv/config";
import { Router, Response } from "express";
import { db } from "../db/index.js";
import { projects, notifications, teamMembers } from "../db/schema.js";
import { eq, and, like, or, desc } from "drizzle-orm";
import { authRequired, type AuthRequest } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";
import { getCompanyPlan } from "../permissions/plans.js";
import { z } from "zod";

const router = Router();

// ─── Validation schemas ───────────────────────────────────

const createProjectSchema = z.object({
  name: z.string().min(1, "Project name is required.").max(255),
  reference: z.string().max(100).optional().default(""),
  location: z.string().min(1, "Location is required.").max(255),
  startDate: z.string().min(1, "Start date is required."),
  completionDate: z.string().min(1, "Completion date is required."),
  clientId: z.string().optional().default(""),
  clientName: z.string().optional().default(""),
  contractType: z.enum([
    "lump-sum",
    "remeasurement",
    "cost-plus",
    "design-and-build",
  ]),
  contractValue: z.string().min(1, "Contract value is required."),
  projectManagerId: z.string().optional().default(""),
  projectManagerName: z.string().optional().default(""),
  quantitySurveyorId: z.string().optional().default(""),
  quantitySurveyorName: z.string().optional().default(""),
  entityId: z.string().optional().default(""),
  currency: z.string().optional().default("USD"),
  taxTreatment: z.string().optional().default(""),
});

// ─── GET /api/projects ────────────────────────────────────

router.get(
  "/",
  authRequired,
  requireRole(
    "company_admin", "finance_director", "quantity_surveyor",
    "project_manager", "site_manager", "procurement_manager",
    "hr_payroll_manager", "plant_manager", "safety_officer",
  ),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const search = (req.query.search as string) || "";
      const status = req.query.status as string;

      const rows = await db
        .select()
        .from(projects)
        .where(
          and(
            eq(projects.companyId, companyId),
            ...(status && status !== "all" ? [eq(projects.status, status)] : []),
            ...(search
              ? [
                  or(
                    like(projects.name, `%${search}%`),
                    like(projects.reference, `%${search}%`),
                    like(projects.clientName, `%${search}%`),
                    like(projects.location, `%${search}%`),
                  ),
                ]
              : []),
          ),
        )
        .orderBy(desc(projects.createdAt));

      res.json({ projects: rows });
    } catch (err) {
      console.error("List projects error:", err);
      res.status(500).json({ error: "Failed to fetch projects." });
    }
  },
);

// ─── GET /api/projects/dashboard ──────────────────────────

router.get(
  "/dashboard",
  authRequired,
  requireRole(
    "company_admin", "finance_director", "quantity_surveyor",
    "project_manager", "site_manager",
  ),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId, userId, userType } = req.auth!;

      let allProjects;

      // Team members only see their assigned projects; founders see everything
      if (userType === "team_member") {
        allProjects = await db
          .select()
          .from(projects)
          .where(
            and(
              eq(projects.companyId, companyId),
              or(eq(projects.projectManagerId, userId), eq(projects.quantitySurveyorId, userId)),
            ),
          )
          .orderBy(desc(projects.createdAt));
      } else {
        allProjects = await db
          .select()
          .from(projects)
          .where(eq(projects.companyId, companyId))
          .orderBy(desc(projects.createdAt));
      }

      const activeProjects = allProjects.filter((p) => p.status === "active");

      const totalBilled = allProjects.reduce(
        (sum, p) => sum + (Number(p.billedToDate) || 0),
        0,
      );
      const totalReceived = allProjects.reduce(
        (sum, p) => sum + (Number(p.receivedToDate) || 0),
        0,
      );
      const totalBudget = allProjects.reduce(
        (sum, p) => sum + (Number(p.budgetTotal) || 0),
        0,
      );
      const totalActual = allProjects.reduce(
        (sum, p) => sum + (Number(p.actualCost) || 0),
        0,
      );
      const totalForecast = allProjects.reduce(
        (sum, p) => sum + (Number(p.forecastCost) || 0),
        0,
      );
      const totalContractValue = allProjects.reduce(
        (sum, p) => sum + (Number(p.contractValue) || 0),
        0,
      );

      const redCount = allProjects.filter((p) => p.ragStatus === "red").length;
      const amberCount = allProjects.filter((p) => p.ragStatus === "amber").length;
      const debtorBalance = totalBilled - totalReceived;
      const grossMargin =
        totalBilled > 0
          ? ((totalBilled - totalActual) / totalBilled) * 100
          : 0;

      const { planId, limits } = await getCompanyPlan(companyId);

      res.json({
        portfolio: {
          projectCount: allProjects.length,
          activeCount: activeProjects.length,
          redCount,
          amberCount,
          totalBilled,
          totalReceived,
          totalBudget,
          totalActual,
          totalForecast,
          totalContractValue,
          debtorBalance,
          grossMargin,
        },
        plan: {
          id: planId,
          maxProjects: limits.maxProjects,
          activeCount: activeProjects.length,
          pctUsed:
            limits.maxProjects === Infinity
              ? 0
              : Math.round((activeProjects.length / limits.maxProjects) * 100),
        },
        projects: allProjects,
      });
    } catch (err) {
      console.error("Dashboard error:", err);
      res.status(500).json({ error: "Failed to fetch dashboard data." });
    }
  },
);

// ─── GET /api/projects/:id ────────────────────────────────

router.get(
  "/:id",
  authRequired,
  requireRole(
    "company_admin", "finance_director", "quantity_surveyor",
    "project_manager", "site_manager", "procurement_manager",
    "hr_payroll_manager", "plant_manager", "safety_officer",
  ),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const id = String(req.params.id);

      const [project] = await db
        .select()
        .from(projects)
        .where(and(eq(projects.id, id), eq(projects.companyId, companyId)));

      if (!project) {
        res.status(404).json({ error: "Project not found." });
        return;
      }

      res.json({ project });
    } catch (err) {
      console.error("Get project error:", err);
      res.status(500).json({ error: "Failed to fetch project." });
    }
  },
);

// ─── POST /api/projects ───────────────────────────────────

router.post(
  "/",
  authRequired,
  requireRole("company_admin"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;

      const parsed = createProjectSchema.safeParse(req.body);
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

      // Check plan project limits
      const { planId, limits } = await getCompanyPlan(companyId);
      const activeProjects = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.companyId, companyId), eq(projects.status, "active")));
      const activeCount = activeProjects.length;

      if (activeCount >= limits.maxProjects) {
        const upgradeHint =
          planId === "starter"
            ? "Upgrade to Growth for up to 40 active projects."
            : planId === "growth"
              ? "Upgrade to Scale for up to 150 active projects."
              : "Contact sales to discuss an Enterprise plan.";
        res.status(403).json({
          error: `Your ${planId} plan allows up to ${limits.maxProjects} active projects. You currently have ${activeCount}.`,
          upgradeHint,
          code: "PLAN_LIMIT_REACHED",
        });
        return;
      }

      const data = parsed.data;

      // Auto-generate reference number: PRJ-YYYYMMDD-XXXX (timestamp-based, no race conditions)
      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
      const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));
      const autoReference = `PRJ-${dateStr}-${randomSuffix}`;

      const [project] = await db
        .insert(projects)
        .values({
          name: data.name,
          reference: data.reference || autoReference,
          location: data.location,
          startDate: new Date(data.startDate),
          completionDate: new Date(data.completionDate),
          clientId: data.clientId || null,
          clientName: data.clientName,
          contractType: data.contractType,
          contractValue: data.contractValue,
          projectManagerId: data.projectManagerId || null,
          projectManagerName: data.projectManagerName,
          quantitySurveyorId: data.quantitySurveyorId || null,
          quantitySurveyorName: data.quantitySurveyorName,
          entityId: data.entityId,
          currency: data.currency,
          taxTreatment: data.taxTreatment,
          companyId,
        })
        .returning();

      // Create notifications for assigned PM and QS
      const { userId: createdByUserId, userType: createdByUserType } = req.auth!;
      const notificationMessages = [];

      if (data.projectManagerId) {
        // Check if the PM is a team member (not a founder)
        const [pmMember] = await db
          .select({ id: teamMembers.id, name: teamMembers.name })
          .from(teamMembers)
          .where(eq(teamMembers.id, data.projectManagerId));

        if (pmMember) {
          await db.insert(notifications).values({
            userId: pmMember.id,
            userType: "team_member",
            companyId,
            type: "project_assignment",
            title: "Assigned as Project Manager",
            message: `You have been assigned as the Project Manager for "${data.name}".`,
            link: `/projects/${project.id}`,
          });
          notificationMessages.push(`Notified ${pmMember.name} of PM assignment`);
        }
      }

      if (data.quantitySurveyorId) {
        const [qsMember] = await db
          .select({ id: teamMembers.id, name: teamMembers.name })
          .from(teamMembers)
          .where(eq(teamMembers.id, data.quantitySurveyorId));

        if (qsMember) {
          await db.insert(notifications).values({
            userId: qsMember.id,
            userType: "team_member",
            companyId,
            type: "project_assignment",
            title: "Assigned as Quantity Surveyor",
            message: `You have been assigned as the Quantity Surveyor for "${data.name}".`,
            link: `/projects/${project.id}`,
          });
          notificationMessages.push(`Notified ${qsMember.name} of QS assignment`);
        }
      }

      res.status(201).json({ project, notifications: notificationMessages });
    } catch (err) {
      console.error("Create project error:", err);
      res.status(500).json({ error: "Failed to create project." });
    }
  },
);

export default router;
