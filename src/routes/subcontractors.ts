import { Router, Response } from "express";
import { db } from "../db/index.js";
import {
  subcontractors, subcontractAwards, paymentApplications, paymentAppLineItems,
  retentionBalances, subcontractorRatings, notifications, projects, projectCostCodes,
} from "../db/schema.js";
import { eq, and, desc, like, or } from "drizzle-orm";
import { authRequired, type AuthRequest } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";
import { z } from "zod";

const router = Router();

// ─── Validation Schemas ───────────────────────────────────

const subcontractorSchema = z.object({
  name: z.string().min(1, "Name is required.").max(255),
  registrationNumber: z.string().optional().default(""),
  taxId: z.string().optional().default(""),
  vatTrn: z.string().optional().default(""),
  bankName: z.string().optional().default(""),
  bankAccountNumber: z.string().optional().default(""),
  tradeClassifications: z.string().optional().default(""),
  geographicCoverage: z.string().optional().default(""),
  insuranceCertificateExpiry: z.string().optional().default(""),
  insuranceProvider: z.string().optional().default(""),
  approvalStatus: z.string().optional().default("pending"),
  contactPerson: z.string().optional().default(""),
  email: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  address: z.string().optional().default(""),
  notes: z.string().optional().default(""),
});

const awardSchema = z.object({
  subcontractorId: z.string().min(1),
  projectId: z.string().min(1),
  costCodeId: z.string().optional().default(""),
  scope: z.string().min(1, "Scope of work is required."),
  contractSum: z.string().min(1, "Contract sum is required."),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  paymentTerms: z.string().optional().default("30"),
  retentionPct: z.string().optional().default("5"),
  liquidatedDamagesRate: z.string().optional().default("0"),
});

// ─── SUBCONTRACTOR REGISTER ───────────────────────────────

// GET /api/subcontractors
router.get(
  "/",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "project_manager", "finance_director", "site_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const search = (req.query.search as string) || "";
      const status = req.query.status as string;

      const rows = await db
        .select()
        .from(subcontractors)
        .where(
          and(
            eq(subcontractors.companyId, companyId),
            ...(status ? [eq(subcontractors.approvalStatus, status)] : []),
            ...(search ? [
              or(
                like(subcontractors.name, `%${search}%`),
                like(subcontractors.contactPerson, `%${search}%`),
                like(subcontractors.email, `%${search}%`),
              ),
            ] : []),
          ),
        )
        .orderBy(subcontractors.name);

      res.json({ subcontractors: rows });
    } catch (err) {
      console.error("List subcontractors error:", err);
      res.status(500).json({ error: "Failed to fetch subcontractors." });
    }
  },
);

// POST /api/subcontractors
router.post(
  "/",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const parsed = subcontractorSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Validation failed.", errors: parsed.error.issues });
        return;
      }

      const values = {
        ...parsed.data,
        companyId,
        insuranceCertificateExpiry: parsed.data.insuranceCertificateExpiry
          ? new Date(parsed.data.insuranceCertificateExpiry)
          : null,
      };
      const [sub] = await db.insert(subcontractors).values(values).returning();
      res.status(201).json({ subcontractor: sub });
    } catch (err) {
      console.error("Create subcontractor error:", err);
      res.status(500).json({ error: "Failed to create subcontractor." });
    }
  },
);

// PATCH /api/subcontractors/:id
router.patch(
  "/:id",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const id = String(req.params.id);
      const [sub] = await db
        .update(subcontractors)
        .set({ ...req.body, updatedAt: new Date() })
        .where(and(eq(subcontractors.id, id), eq(subcontractors.companyId, companyId)))
        .returning();

      if (!sub) { res.status(404).json({ error: "Subcontractor not found." }); return; }
      res.json({ subcontractor: sub });
    } catch (err) {
      res.status(500).json({ error: "Failed to update subcontractor." });
    }
  },
);

// DELETE /api/subcontractors/:id
router.delete(
  "/:id",
  authRequired,
  requireRole("company_admin"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const id = String(req.params.id);
      await db.delete(subcontractors).where(and(eq(subcontractors.id, id), eq(subcontractors.companyId, companyId)));
      res.json({ message: "Subcontractor deleted." });
    } catch (err) {
      res.status(500).json({ error: "Failed to delete subcontractor." });
    }
  },
);

// ─── SUBCONTRACT AWARDS ──────────────────────────────────

// GET /api/subcontractors/awards
router.get(
  "/awards",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "project_manager", "finance_director"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = req.query.projectId as string;

      const rows = await db
        .select()
        .from(subcontractAwards)
        .where(
          and(
            eq(subcontractAwards.companyId, companyId),
            ...(projectId ? [eq(subcontractAwards.projectId, projectId)] : []),
          ),
        )
        .orderBy(desc(subcontractAwards.createdAt));

      res.json({ awards: rows });
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch awards." });
    }
  },
);

// POST /api/subcontractors/awards
router.post(
  "/awards",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const parsed = awardSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Validation failed.", errors: parsed.error.issues });
        return;
      }

      const data = parsed.data;
      const [award] = await db
        .insert(subcontractAwards)
        .values({
          companyId, subcontractorId: data.subcontractorId, projectId: data.projectId,
          costCodeId: data.costCodeId || null, scope: data.scope, contractSum: data.contractSum,
          startDate: new Date(data.startDate), endDate: new Date(data.endDate),
          paymentTerms: data.paymentTerms, retentionPct: data.retentionPct,
          liquidatedDamagesRate: data.liquidatedDamagesRate,
        })
        .returning();

      // Create retention balance
      await db.insert(retentionBalances).values({
        companyId, awardId: award.id, subcontractorId: data.subcontractorId,
        projectId: data.projectId, totalRetained: "0",
      });

      res.status(201).json({ award });
    } catch (err) {
      console.error("Create award error:", err);
      res.status(500).json({ error: "Failed to create award." });
    }
  },
);

// PATCH /api/subcontractors/awards/:id
router.patch(
  "/awards/:id",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const id = String(req.params.id);
      const [award] = await db
        .update(subcontractAwards)
        .set({ ...req.body, updatedAt: new Date() })
        .where(and(eq(subcontractAwards.id, id), eq(subcontractAwards.companyId, companyId)))
        .returning();

      if (!award) { res.status(404).json({ error: "Award not found." }); return; }
      res.json({ award });
    } catch (err) {
      res.status(500).json({ error: "Failed to update award." });
    }
  },
);

// ─── PAYMENT APPLICATIONS (4-Step Workflow) ─────────────

// GET /api/subcontractors/payments
router.get(
  "/payments",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "project_manager", "site_manager", "finance_director"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const projectId = req.query.projectId as string;
      const awardId = req.query.awardId as string;

      const rows = await db
        .select()
        .from(paymentApplications)
        .where(
          and(
            eq(paymentApplications.companyId, companyId),
            ...(projectId ? [eq(paymentApplications.projectId, projectId)] : []),
            ...(awardId ? [eq(paymentApplications.awardId, awardId)] : []),
          ),
        )
        .orderBy(desc(paymentApplications.createdAt));

      res.json({ payments: rows });
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch payments." });
    }
  },
);

// POST /api/subcontractors/payments — submit a claim (Step 1)
router.post(
  "/payments",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "site_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const { awardId, subcontractorId, projectId, claimPeriod, submittedAmount, lineItems } = req.body;

      const [payment] = await db
        .insert(paymentApplications)
        .values({
          companyId, awardId, subcontractorId, projectId,
          claimPeriod, submittedAmount: submittedAmount || "0",
          status: "submitted",
        })
        .returning();

      // Insert line items
      if (lineItems && lineItems.length > 0) {
        await db.insert(paymentAppLineItems).values(
          lineItems.map((li: any, i: number) => ({
            paymentAppId: payment.id,
            description: li.description || "",
            boqRef: li.boqRef || "",
            submittedQty: li.submittedQty || "0",
            unitRate: li.unitRate || "0",
            submittedValue: li.submittedValue || "0",
            sortOrder: String(i + 1),
          })),
        );
      }

      // Notify site manager
      res.status(201).json({ payment });
    } catch (err) {
      console.error("Submit payment error:", err);
      res.status(500).json({ error: "Failed to submit payment application." });
    }
  },
);

// PATCH /api/subcontractors/payments/:id/certify — Site manager certifies (Step 2)
router.patch(
  "/payments/:id/certify",
  authRequired,
  requireRole("company_admin", "site_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const id = String(req.params.id);
      const { certifiedAmount, siteManagerNotes, lineItems } = req.body;

      const [payment] = await db
        .update(paymentApplications)
        .set({
          certifiedAmount: certifiedAmount || "0",
          siteManagerNotes: siteManagerNotes || "",
          status: "site_certified",
          updatedAt: new Date(),
        })
        .where(and(eq(paymentApplications.id, id), eq(paymentApplications.companyId, companyId)))
        .returning();

      // Update line items with certified quantities
      if (lineItems && lineItems.length > 0) {
        for (const li of lineItems) {
          await db
            .update(paymentAppLineItems)
            .set({ certifiedQty: li.certifiedQty || "0", certifiedValue: li.certifiedValue || "0", siteNotes: li.siteNotes || "" })
            .where(eq(paymentAppLineItems.id, li.id));
        }
      }

      res.json({ payment });
    } catch (err) {
      res.status(500).json({ error: "Failed to certify payment." });
    }
  },
);

// PATCH /api/subcontractors/payments/:id/approve — QS approves (Step 3)
router.patch(
  "/payments/:id/approve",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const id = String(req.params.id);
      const { qsApprovedAmount, qsNotes, lineItems } = req.body;

      const [payment] = await db
        .select()
        .from(paymentApplications)
        .where(and(eq(paymentApplications.id, id), eq(paymentApplications.companyId, companyId)))
        .limit(1);

      if (!payment) { res.status(404).json({ error: "Payment not found." }); return; }

      // Get award retention %
      const [award] = await db
        .select()
        .from(subcontractAwards)
        .where(eq(subcontractAwards.id, payment.awardId))
        .limit(1);

      const retentionPct = Number(award?.retentionPct || 5);
      const approvedAmount = Number(qsApprovedAmount || payment.certifiedAmount || 0);
      const retentionAmount = (approvedAmount * retentionPct) / 100;
      const netPayment = approvedAmount - retentionAmount;

      // Update retention balance
      const [retention] = await db
        .select()
        .from(retentionBalances)
        .where(eq(retentionBalances.awardId, payment.awardId))
        .limit(1);

      if (retention) {
        const newTotal = Number(retention.totalRetained) + retentionAmount;
        await db
          .update(retentionBalances)
          .set({ totalRetained: String(newTotal) })
          .where(eq(retentionBalances.id, retention.id));
      }

      await db
        .update(paymentApplications)
        .set({
          qsApprovedAmount: String(approvedAmount),
          retentionWithheld: String(retentionAmount),
          netPayment: String(netPayment),
          qsNotes: qsNotes || "",
          status: "qs_approved",
          updatedAt: new Date(),
        })
        .where(eq(paymentApplications.id, id));

      // Update line items with QS approved values
      if (lineItems && lineItems.length > 0) {
        for (const li of lineItems) {
          await db
            .update(paymentAppLineItems)
            .set({ qsApprovedValue: li.qsApprovedValue || "0", qsNotes: li.qsNotes || "" })
            .where(eq(paymentAppLineItems.id, li.id));
        }
      }

      const [updated] = await db
        .select()
        .from(paymentApplications)
        .where(eq(paymentApplications.id, id))
        .limit(1);

      res.json({ payment: updated });
    } catch (err) {
      console.error("Approve payment error:", err);
      res.status(500).json({ error: "Failed to approve payment." });
    }
  },
);

// PATCH /api/subcontractors/payments/:id/pay — Mark as paid (Step 4)
router.patch(
  "/payments/:id/pay",
  authRequired,
  requireRole("company_admin", "finance_director"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const id = String(req.params.id);
      const { paymentVoucherId } = req.body;

      const [payment] = await db
        .update(paymentApplications)
        .set({
          status: "paid",
          paymentVoucherId: paymentVoucherId || "",
          paidAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(paymentApplications.id, id), eq(paymentApplications.companyId, companyId)))
        .returning();

      res.json({ payment });
    } catch (err) {
      res.status(500).json({ error: "Failed to mark payment as paid." });
    }
  },
);

// ─── RETENTION ────────────────────────────────────────────

// GET /api/subcontractors/retention
router.get(
  "/retention",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "finance_director"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const rows = await db
        .select()
        .from(retentionBalances)
        .where(eq(retentionBalances.companyId, companyId))
        .orderBy(desc(retentionBalances.createdAt));

      res.json({ retention: rows });
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch retention data." });
    }
  },
);

// PATCH /api/subcontractors/retention/:id/release — Release retention moiety
router.patch(
  "/retention/:id/release",
  authRequired,
  requireRole("company_admin", "quantity_surveyor"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const id = String(req.params.id);
      const { moiety } = req.body; // "first" or "final"

      const updates: Record<string, any> = { updatedAt: new Date() };
      if (moiety === "first") {
        updates.firstMoietyReleased = true;
        updates.firstMoietyAmount = req.body.amount || "0";
        updates.firstMoietyReleasedAt = new Date();
      } else {
        updates.finalRetentionReleased = true;
        updates.finalReleaseAmount = req.body.amount || "0";
        updates.finalReleaseAt = new Date();
      }

      const [retention] = await db
        .update(retentionBalances)
        .set(updates)
        .where(and(eq(retentionBalances.id, id), eq(retentionBalances.companyId, companyId)))
        .returning();

      res.json({ retention });
    } catch (err) {
      res.status(500).json({ error: "Failed to release retention." });
    }
  },
);

// ─── PERFORMANCE RATINGS ─────────────────────────────────

// GET /api/subcontractors/ratings
router.get(
  "/ratings",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "site_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const subId = req.query.subcontractorId as string;

      const rows = await db
        .select()
        .from(subcontractorRatings)
        .where(
          and(
            eq(subcontractorRatings.companyId, companyId),
            ...(subId ? [eq(subcontractorRatings.subcontractorId, subId)] : []),
          ),
        )
        .orderBy(desc(subcontractorRatings.createdAt));

      res.json({ ratings: rows });
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch ratings." });
    }
  },
);

// POST /api/subcontractors/ratings
router.post(
  "/ratings",
  authRequired,
  requireRole("company_admin", "site_manager"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const { subcontractorId, projectId, awardId, qualityScore, programmeScore, safetyScore, responsivenessScore, comments } = req.body;

      const scores = [qualityScore, programmeScore, safetyScore, responsivenessScore].map(Number);
      const overallScore = scores.reduce((s: number, v: number) => s + v, 0) / scores.length;

      const [rating] = await db
        .insert(subcontractorRatings)
        .values({
          companyId, subcontractorId, projectId, awardId,
          qualityScore: qualityScore || "0", programmeScore: programmeScore || "0",
          safetyScore: safetyScore || "0", responsivenessScore: responsivenessScore || "0",
          overallScore: String(Math.round(overallScore)),
          comments: comments || "", ratedById: req.auth!.userId,
        })
        .returning();

      // Update subcontractor performance score (average of all ratings)
      const allRatings = await db
        .select()
        .from(subcontractorRatings)
        .where(eq(subcontractorRatings.subcontractorId, subcontractorId));

      const avgScore = allRatings.reduce((s: number, r: any) => s + Number(r.overallScore || 0), 0) / allRatings.length;

      await db
        .update(subcontractors)
        .set({ performanceScore: String(Math.round(avgScore)) })
        .where(eq(subcontractors.id, subcontractorId));

      res.status(201).json({ rating });
    } catch (err) {
      console.error("Create rating error:", err);
      res.status(500).json({ error: "Failed to create rating." });
    }
  },
);

// ─── VARIATION ORDERS (separate router for cleanliness) ──

export default router;
