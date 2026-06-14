import { Response, NextFunction } from "express";
import { db } from "../db/index.js";
import { projects } from "../db/schema.js";
import { eq, and, or } from "drizzle-orm";
import { type AuthRequest } from "../middleware/auth.js";
import { getRoleId, isCompanyWideRole } from "../middleware/requireRole.js";

/**
 * Enforces project-scoped access for roles that are not company-wide.
 * Company-wide roles (company_admin, finance_director, etc.) skip this check.
 * Scoped roles (QS, PM, Site Manager) can only access projects they are assigned to.
 *
 * Usage: place AFTER requireRole and BEFORE the route handler.
 * Reads project ID from req.params or req.body.
 */
export async function requireProjectAccess(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const auth = req.auth;
  if (!auth) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }

  // Founders are always company_admin — skip scope check
  if (auth.userType === "founder") {
    next();
    return;
  }

  const userRoleId = getRoleId(auth.role);

  // Company-wide roles skip scope check
  if (isCompanyWideRole(userRoleId)) {
    next();
    return;
  }

  // Get project ID from params or body
  const projectId = req.params.projectId
    || req.params.id
    || (req.body && req.body.projectId)
    || "";

  if (!projectId) {
    res.status(400).json({ error: "Project ID is required for this action." });
    return;
  }

  // Check if the user is assigned to this project as PM or QS
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(
      and(
        eq(projects.id, projectId),
        eq(projects.companyId, auth.companyId),
        or(
          eq(projects.projectManagerId, auth.userId),
          eq(projects.quantitySurveyorId, auth.userId),
        ),
      ),
    );

  if (!project) {
    res.status(403).json({
      error: "Project access denied",
      message: "You are not assigned to this project.",
    });
    return;
  }

  next();
}
