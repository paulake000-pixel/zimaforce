import { Router, Response } from "express";
import { db } from "../db/index.js";
import { teamMembers, founders, projects } from "../db/schema.js";
import { eq, and } from "drizzle-orm";
import { authRequired, type AuthRequest } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";
import { getCompanyPlan } from "../permissions/plans.js";
import { z } from "zod";

const router = Router();

// ─── Validation ───────────────────────────────────────────

const inviteTeamMemberSchema = z.object({
  name: z.string().min(1, "Name is required.").max(255),
  email: z.string().email("Valid email is required.").max(255),
  role: z.string().max(255).optional().default(""),
});

// ─── GET /api/team-members ────────────────────────────────

router.get(
  "/",
  authRequired,
  requireRole("company_admin", "hr_payroll_manager", "project_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;

      const rows = await db
        .select()
        .from(teamMembers)
        .where(eq(teamMembers.companyId, companyId))
        .orderBy(teamMembers.name);

      res.json({ teamMembers: rows });
    } catch (err) {
      console.error("List team members error:", err);
      res.status(500).json({ error: "Failed to fetch team members." });
    }
  },
);

// ─── POST /api/team-members/invite ────────────────────────

router.post(
  "/invite",
  authRequired,
  requireRole("company_admin", "hr_payroll_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;

      const parsed = inviteTeamMemberSchema.safeParse(req.body);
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

      const { name, email, role } = parsed.data;
      const normalizedEmail = email.toLowerCase().trim();

      // Global duplicate check — email must be unique across ALL companies
      const globalExisting = await db
        .select({ id: teamMembers.id })
        .from(teamMembers)
        .where(eq(teamMembers.email, normalizedEmail));

      if (globalExisting.length > 0) {
        res.status(409).json({
          error: "This email is already in use by another account in the system. Each email address can only be used once.",
        });
        return;
      }

      // Also check founders table (prevent email conflicts with founder accounts)
      const [founderDuplicate] = await db
        .select({ id: founders.id })
        .from(founders)
        .where(eq(founders.email, normalizedEmail));

      if (founderDuplicate) {
        res.status(409).json({
          error: "This email is already in use by a company founder account.",
        });
        return;
      }

      // Check plan user limits
      const { planId, limits } = await getCompanyPlan(companyId);
      const teamCount = await db
        .select()
        .from(teamMembers)
        .where(eq(teamMembers.companyId, companyId));

      if (teamCount.length >= limits.maxUsers) {
        res.status(403).json({
          error: `Your ${planId} plan allows up to ${limits.maxUsers === Infinity ? "unlimited" : limits.maxUsers} team members.`,
          code: "PLAN_LIMIT_REACHED",
          upgradeHint: "Contact sales to increase your plan limits.",
        });
        return;
      }

      const [member] = await db
        .insert(teamMembers)
        .values({
          name: name.trim(),
          email: normalizedEmail,
          role: role || "",
          companyId,
        })
        .returning();

      res.status(201).json({ teamMember: member });
    } catch (err) {
      console.error("Invite team member error:", err);
      res.status(500).json({ error: "Failed to invite team member." });
    }
  },
);

// ─── DELETE /api/team-members/:id ─────────────────────────

router.delete(
  "/:id",
  authRequired,
  requireRole("company_admin", "hr_payroll_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const memberId = String(req.params.id);

      // Verify the member belongs to this company
      const [member] = await db
        .select({ id: teamMembers.id, name: teamMembers.name })
        .from(teamMembers)
        .where(
          and(eq(teamMembers.id, memberId), eq(teamMembers.companyId, companyId)),
        );

      if (!member) {
        res.status(404).json({ error: "Team member not found." });
        return;
      }

      // Null out references in projects before deleting
      await db
        .update(projects)
        .set({ projectManagerId: null })
        .where(eq(projects.projectManagerId, memberId));
      await db
        .update(projects)
        .set({ quantitySurveyorId: null })
        .where(eq(projects.quantitySurveyorId, memberId));

      await db.delete(teamMembers).where(eq(teamMembers.id, memberId));

      res.json({ message: `Team member "${member.name}" removed successfully.` });
    } catch (err) {
      console.error("Remove team member error:", err);
      res.status(500).json({ error: "Failed to remove team member." });
    }
  },
);

export default router;
