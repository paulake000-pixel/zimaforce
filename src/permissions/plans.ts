import { db } from "../db/index.js";
import { subscriptions } from "../db/schema.js";
import { eq } from "drizzle-orm";

// ─── Plan limit constants ─────────────────────────────────

export const PLAN_LIMITS = {
  starter: { maxProjects: 10, maxUsers: 5 },
  growth: { maxProjects: 40, maxUsers: Infinity },
  scale: { maxProjects: 150, maxUsers: Infinity },
  enterprise: { maxProjects: Infinity, maxUsers: Infinity },
} as const;

export type PlanId = keyof typeof PLAN_LIMITS;

// ─── Get company plan ─────────────────────────────────────

export async function getCompanyPlan(companyId: string) {
  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.companyId, companyId));
  const planId = (sub?.plan ?? "starter") as PlanId;
  return { planId, limits: PLAN_LIMITS[planId] };
}
