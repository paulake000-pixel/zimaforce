// ─── Role-Based Permissions ──────────────────────────────

export type TeamRole =
  | "CEO / Managing Director"
  | "CFO / Finance Director"
  | "Operations Director"
  | "Project Manager"
  | "Quantity Surveyor"
  | "Site Manager"
  | "Procurement Manager"
  | "HR / Payroll Manager"
  | "Safety Officer"
  | "Estimator"
  | "Engineer"
  | "Administrator";

export const VALID_ROLES: TeamRole[] = [
  "CEO / Managing Director",
  "CFO / Finance Director",
  "Operations Director",
  "Project Manager",
  "Quantity Surveyor",
  "Site Manager",
  "Procurement Manager",
  "HR / Payroll Manager",
  "Safety Officer",
  "Estimator",
  "Engineer",
  "Administrator",
];

export interface RolePermissions {
  dashboard: boolean;
  projects: boolean;
  team: boolean;
  subcontractors: boolean;
  procurement: boolean;
  labour: boolean;
  plant: boolean;
  billing: boolean;
  accounts: boolean;
  documents: boolean;
  safety: boolean;
}

// Full access for admin roles
const FULL_ACCESS: RolePermissions = {
  dashboard: true,
  projects: true,
  team: true,
  subcontractors: true,
  procurement: true,
  labour: true,
  plant: true,
  billing: true,
  accounts: true,
  documents: true,
  safety: true,
};

// Define which modules each role can access
export const ROLE_PERMISSIONS: Record<TeamRole, RolePermissions> = {
  "CEO / Managing Director": FULL_ACCESS,
  "Operations Director": FULL_ACCESS,
  "Administrator": FULL_ACCESS,
  "CFO / Finance Director": {
    dashboard: true,
    projects: true,
    team: true,
    subcontractors: true,
    procurement: true,
    labour: false,
    plant: false,
    billing: true,
    accounts: true,
    documents: true,
    safety: false,
  },
  "Project Manager": {
    dashboard: true,
    projects: true,
    team: true,
    subcontractors: true,
    procurement: true,
    labour: true,
    plant: true,
    billing: true,
    documents: true,
    accounts: false,
    safety: true,
  },
  "Quantity Surveyor": {
    dashboard: true,
    projects: true,
    team: false,
    subcontractors: true,
    procurement: false,
    labour: false,
    plant: false,
    billing: true,
    documents: true,
    accounts: false,
    safety: false,
  },
  "Site Manager": {
    dashboard: false,
    projects: true,
    team: false,
    subcontractors: false,
    procurement: true,
    labour: true,
    plant: false,
    billing: false,
    documents: true,
    accounts: false,
    safety: true,
  },
  "Procurement Manager": {
    dashboard: false,
    projects: true,
    team: false,
    subcontractors: true,
    procurement: true,
    labour: false,
    plant: false,
    billing: false,
    documents: true,
    accounts: false,
    safety: false,
  },
  "HR / Payroll Manager": {
    dashboard: false,
    projects: false,
    team: true,
    subcontractors: false,
    procurement: false,
    labour: true,
    plant: false,
    billing: false,
    documents: true,
    accounts: false,
    safety: false,
  },
  "Safety Officer": {
    dashboard: false,
    projects: false,
    team: false,
    subcontractors: false,
    procurement: false,
    labour: true,
    plant: false,
    billing: false,
    documents: true,
    accounts: false,
    safety: true,
  },
  "Estimator": {
    dashboard: true,
    projects: true,
    team: false,
    subcontractors: true,
    procurement: false,
    labour: false,
    plant: false,
    billing: true,
    documents: true,
    accounts: false,
    safety: false,
  },
  "Engineer": {
    dashboard: false,
    projects: true,
    team: false,
    subcontractors: false,
    procurement: false,
    labour: false,
    plant: false,
    billing: false,
    documents: true,
    accounts: false,
    safety: false,
  },
};
