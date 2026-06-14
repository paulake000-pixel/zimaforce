import { Response, NextFunction } from "express";
import { type AuthRequest } from "../middleware/auth.js";

// ─── Role IDs (slugs used in permission logic) ───────────

export type Role =
  | "company_admin"
  | "finance_director"
  | "quantity_surveyor"
  | "project_manager"
  | "site_manager"
  | "procurement_manager"
  | "hr_payroll_manager"
  | "plant_manager"
  | "safety_officer"
  | "subcontractor_external"
  | "client_external";

// ─── Display name → Role ID mapping ─────────────────────
// Display names are stored in the DB; Role IDs are used in code

const ROLE_MAP: Record<string, Role> = {
  "CEO / Managing Director": "company_admin",
  "Operations Director": "company_admin",
  "Administrator": "company_admin",
  "CFO / Finance Director": "finance_director",
  "Project Manager": "project_manager",
  "Quantity Surveyor": "quantity_surveyor",
  "Site Manager": "site_manager",
  "Procurement Manager": "procurement_manager",
  "HR / Payroll Manager": "hr_payroll_manager",
  "Plant / Equipment Manager": "plant_manager",
  "Safety Officer": "safety_officer",
};

export function getRoleId(displayName: string): Role {
  return ROLE_MAP[displayName] ?? "company_admin";
}

// ─── Require role middleware ────────────────────────────
// Rejects if the user's role is not in the allowed list.
// For founders: they are always treated as company_admin.

export function requireRole(...allowedRoles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const auth = req.auth;
    if (!auth) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }

    // Founders are always company_admin
    const userRole: Role = auth.userType === "founder" ? "company_admin" : getRoleId(auth.role);

    if (!allowedRoles.includes(userRole)) {
      res.status(403).json({
        error: "Access denied",
        message: "You do not have permission to perform this action.",
      });
      return;
    }

    next();
  };
}

// ─── Company-wide roles (skip project scope check) ──────

export const COMPANY_WIDE_ROLES: Role[] = [
  "company_admin",
  "finance_director",
  "procurement_manager",
  "hr_payroll_manager",
  "plant_manager",
  "safety_officer",
];

export function isCompanyWideRole(role: Role): boolean {
  return COMPANY_WIDE_ROLES.includes(role);
}
