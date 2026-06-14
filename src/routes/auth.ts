import "dotenv/config";
import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { db } from "../db/index.js";
import { companies, founders, teamMembers, costCodes, subscriptions, signupPreferences } from "../db/schema.js";
import { eq, and } from "drizzle-orm";
import { validate } from "../validation/middleware.js";
import { signupSchema, loginSchema, onboardingSchema } from "../validation/schemas.js";
import { authRequired, generateToken, type AuthRequest } from "../middleware/auth.js";
import { z } from "zod";

const router = Router();

// ─── POST /api/auth/check-email ──────────────────────────
// Two-step login: step 1 — check if email exists and its state

router.post(
  "/check-email",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { email } = req.body;
      if (!email || typeof email !== "string") {
        res.status(400).json({ error: "Email is required." });
        return;
      }

      const normalizedEmail = email.toLowerCase().trim();

      // Check founders table
      const [founder] = await db
        .select({ id: founders.id, name: founders.name, companyId: founders.companyId })
        .from(founders)
        .where(eq(founders.email, normalizedEmail));

      if (founder) {
        res.json({
          exists: true,
          hasPassword: true,
          userType: "founder",
          name: founder.name,
        });
        return;
      }

      // Check team_members table
      const [member] = await db
        .select({
          id: teamMembers.id,
          name: teamMembers.name,
          companyId: teamMembers.companyId,
          hasPassword: teamMembers.password,
        })
        .from(teamMembers)
        .where(eq(teamMembers.email, normalizedEmail));

      if (member) {
        res.json({
          exists: true,
          hasPassword: !!member.hasPassword,
          userType: "team_member",
          name: member.name,
        });
        return;
      }

      res.json({ exists: false });
    } catch (err) {
      console.error("Check email error:", err);
      res.status(500).json({ error: "Internal server error." });
    }
  },
);

// ─── POST /api/auth/set-password ─────────────────────────
// Team member sets their initial password

const setPasswordSchema = z.object({
  email: z.string().email("Valid email is required."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});

router.post(
  "/set-password",
  validate(setPasswordSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, password } = req.body;
      const normalizedEmail = email.toLowerCase().trim();

      // Find the team member
      const [member] = await db
        .select({
          id: teamMembers.id,
          name: teamMembers.name,
          companyId: teamMembers.companyId,
          password: teamMembers.password,
          role: teamMembers.role,
        })
        .from(teamMembers)
        .where(eq(teamMembers.email, normalizedEmail));

      if (!member) {
        res.status(404).json({ error: "No team member found with this email." });
        return;
      }

      // Check if they already have a password
      if (member.password) {
        res.status(400).json({
          error: "This account already has a password set. Please sign in instead.",
        });
        return;
      }

      // Hash and set the password
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      await db
        .update(teamMembers)
        .set({ password: hashedPassword, acceptedAt: new Date() })
        .where(eq(teamMembers.id, member.id));

      // Fetch company info for the token
      const [company] = await db
        .select()
        .from(companies)
        .where(eq(companies.id, member.companyId));

      // Generate token with the correct role from the DB
      const token = generateToken({
        userId: member.id,
        email: normalizedEmail,
        companyId: member.companyId,
        userType: "team_member",
        name: member.name,
        role: member.role,
      });

      res.json({
        token,
        user: {
          id: member.id,
          name: member.name,
          email: normalizedEmail,
          role: member.role,
          userType: "team_member",
        },
        company: {
          id: company.id,
          name: company.name,
          onboardingComplete: company.onboardingComplete,
        },
        subscription: null,
      });
    } catch (err) {
      console.error("Set password error:", err);
      res.status(500).json({ error: "Internal server error." });
    }
  },
);

// ─── POST /api/auth/signup ───────────────────────────────

router.post(
  "/signup",
  validate(signupSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { plan, company: companyData, founder: founderData, preferences: prefsData } = req.body;

      const companyName = companyData.name.trim();
      const phone = companyData.phone.trim();
      const tradeLicenceDate = companyData.tradeLicenceExpiryDate
        ? new Date(companyData.tradeLicenceExpiryDate)
        : null;

      const founderName = founderData.name.trim();
      const founderEmail = founderData.email.trim().toLowerCase();
      const founderPassword = founderData.password;
      const position = founderData.position.trim();

      // Check if email exists in either table globally
      const [existingFounder] = await db.select({ id: founders.id }).from(founders).where(eq(founders.email, founderEmail));
      const [existingMember] = await db.select({ id: teamMembers.id }).from(teamMembers).where(eq(teamMembers.email, founderEmail));
      if (existingFounder || existingMember) {
        res.status(409).json({ error: "An account with this email already exists." });
        return;
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(founderPassword, salt);

      const result = await db.transaction(async (tx) => {
        const [company] = await tx
          .insert(companies)
          .values({
            name: companyName,
            tradeLicenceNumber: companyData.tradeLicenceNumber?.trim() || "",
            licenceIssuingAuthority: companyData.licenceIssuingAuthority?.trim() || "",
            tradeLicenceExpiryDate: tradeLicenceDate,
            vatTrn: companyData.vatTrn?.trim() || "",
            corporateTaxNumber: companyData.corporateTaxNumber?.trim() || "",
            country: "United Arab Emirates",
            emirate: companyData.emirate?.trim() || "",
            companyStructure: companyData.companyStructure?.trim() || "",
            phone,
            size: companyData.size?.trim() || "",
            currency: "AED",
          })
          .returning();

        const [founder] = await tx
          .insert(founders)
          .values({
            name: founderName,
            position,
            email: founderEmail,
            password: hashedPassword,
            companyId: company.id,
          })
          .returning();

        const [subscription] = await tx
          .insert(subscriptions)
          .values({
            plan,
            status: "trial",
            companyId: company.id,
          })
          .returning();

        await tx.insert(signupPreferences).values({
          projectCount: prefsData.projectCount || "",
          heardFrom: prefsData.heardFrom || "",
          needsDataImport: prefsData.needsDataImport || false,
          companyId: company.id,
        });

        return { company, founder, subscription };
      });

      const token = generateToken({
        userId: result.founder.id,
        email: result.founder.email,
        companyId: result.company.id,
        userType: "founder",
        name: result.founder.name,
        role: result.founder.position,
      });

      res.status(201).json({
        token,
        user: {
          id: result.founder.id,
          name: result.founder.name,
          email: result.founder.email,
          role: result.founder.position,
          userType: "founder",
        },
        company: {
          id: result.company.id,
          name: result.company.name,
          tradeLicenceNumber: result.company.tradeLicenceNumber,
          licenceIssuingAuthority: result.company.licenceIssuingAuthority,
          tradeLicenceExpiryDate: result.company.tradeLicenceExpiryDate,
          vatTrn: result.company.vatTrn,
          corporateTaxNumber: result.company.corporateTaxNumber,
          country: result.company.country,
          emirate: result.company.emirate,
          companyStructure: result.company.companyStructure,
          currency: result.company.currency,
          onboardingComplete: result.company.onboardingComplete,
        },
        subscription: {
          plan: result.subscription.plan,
          status: result.subscription.status,
        },
      });
    } catch (err) {
      console.error("Signup error:", err);
      res.status(500).json({ error: "Internal server error during signup." });
    }
  },
);

// ─── POST /api/auth/login ────────────────────────────────
// Handles both founders and team members

router.post(
  "/login",
  validate(loginSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, password } = req.body;
      const normalizedEmail = email.toLowerCase().trim();

      // Try founder login first
      const founderRows = await db
        .select({
          founder: founders,
          company: companies,
          subscription: subscriptions,
        })
        .from(founders)
        .innerJoin(companies, eq(founders.companyId, companies.id))
        .leftJoin(subscriptions, eq(companies.id, subscriptions.companyId))
        .where(eq(founders.email, normalizedEmail));

      if (founderRows.length > 0) {
        const { founder, company, subscription } = founderRows[0];
        const validPassword = await bcrypt.compare(password, founder.password);
        if (!validPassword) {
          res.status(401).json({ error: "Invalid email or password." });
          return;
        }

        const token = generateToken({
          userId: founder.id,
          email: founder.email,
          companyId: company.id,
          userType: "founder",
          name: founder.name,
          role: founder.position,
        });

        res.json({
          token,
          user: {
            id: founder.id,
            name: founder.name,
            email: founder.email,
            role: founder.position,
            userType: "founder",
          },
          company: {
            id: company.id,
            name: company.name,
            tradeLicenceNumber: company.tradeLicenceNumber,
            licenceIssuingAuthority: company.licenceIssuingAuthority,
            tradeLicenceExpiryDate: company.tradeLicenceExpiryDate,
            vatTrn: company.vatTrn,
            corporateTaxNumber: company.corporateTaxNumber,
            country: company.country,
            emirate: company.emirate,
            companyStructure: company.companyStructure,
            currency: company.currency,
            address: company.address,
            city: company.city,
            phone: company.phone,
            onboardingComplete: company.onboardingComplete,
          },
          subscription: subscription
            ? { plan: subscription.plan, status: subscription.status }
            : null,
        });
        return;
      }

      // Try team member login
      const [member] = await db
        .select({
          member: teamMembers,
          company: companies,
        })
        .from(teamMembers)
        .innerJoin(companies, eq(teamMembers.companyId, companies.id))
        .where(eq(teamMembers.email, normalizedEmail));

      if (!member) {
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }

      const validPassword = await bcrypt.compare(password, member.member.password || "");
      if (!validPassword) {
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }

      // Fetch subscription
      const [subscription] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.companyId, member.member.companyId));

      const token = generateToken({
        userId: member.member.id,
        email: member.member.email,
        companyId: member.company.id,
        userType: "team_member",
        name: member.member.name,
        role: member.member.role,
      });

      res.json({
        token,
        user: {
          id: member.member.id,
          name: member.member.name,
          email: member.member.email,
          role: member.member.role,
          userType: "team_member",
        },
        company: {
          id: member.company.id,
          name: member.company.name,
          onboardingComplete: member.company.onboardingComplete,
          currency: member.company.currency,
        },
        subscription: subscription
          ? { plan: subscription.plan, status: subscription.status }
          : null,
      });
    } catch (err) {
      console.error("Login error:", err);
      res.status(500).json({ error: "Internal server error during login." });
    }
  },
);

// ─── POST /api/auth/onboarding-complete ──────────────────

router.post(
  "/onboarding-complete",
  authRequired,
  validate(onboardingSchema),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyProfile, teamMembers: invitedMembers, selectedCostCodes: selectedCodes } = req.body;
      const { companyId } = req.auth!;

      const companyRows = await db.select().from(companies).where(eq(companies.id, companyId));
      if (companyRows.length === 0) {
        res.status(404).json({ error: "Company not found." });
        return;
      }

      await db.transaction(async (tx) => {
        const updateData: Record<string, unknown> = {
          name: companyProfile.name,
          address: companyProfile.address,
          city: companyProfile.city,
          website: companyProfile.website || "",
          onboardingComplete: true,
        };

        if (companyProfile.vatTrn) updateData.vatTrn = companyProfile.vatTrn;
        if (companyProfile.corporateTaxNumber) updateData.corporateTaxNumber = companyProfile.corporateTaxNumber;
        if (companyProfile.tradeLicenceExpiryDate) updateData.tradeLicenceExpiryDate = new Date(companyProfile.tradeLicenceExpiryDate);

        await tx.update(companies).set(updateData).where(eq(companies.id, companyId));

        if (Array.isArray(invitedMembers)) {
          for (const member of invitedMembers) {
            if (member.name && member.email) {
              const [existing] = await tx
                .select({ id: teamMembers.id })
                .from(teamMembers)
                .where(eq(teamMembers.email, member.email));

              if (existing) {
                await tx
                  .update(teamMembers)
                  .set({ name: member.name, role: member.role || "" })
                  .where(eq(teamMembers.id, existing.id));
              } else {
                await tx.insert(teamMembers).values({
                  name: member.name,
                  email: member.email,
                  role: member.role || "",
                  companyId,
                });
              }
            }
          }
        }

        // Upsert cost codes
        if (Array.isArray(selectedCodes)) {
          const codesMap: Record<string, string> = {
            "01": "Site Establishment & Preliminaries",
            "02": "Earthworks & Excavation",
            "03": "Concrete Works",
            "04": "Reinforcement Steel",
            "05": "Formwork & Falsework",
            "06": "Masonry & Blockwork",
            "07": "Structural Steelwork",
            "08": "Roofing & Cladding",
            "09": "Plumbing & Drainage",
            "10": "Electrical Installations",
          };
          for (const code of selectedCodes) {
            if (codesMap[code]) {
              const [existing] = await tx
                .select({ id: costCodes.id })
                .from(costCodes)
                .where(and(eq(costCodes.code, code), eq(costCodes.companyId, companyId)));
              if (!existing) {
                await tx.insert(costCodes).values({ code, description: codesMap[code], companyId });
              }
            }
          }
        }
      });

      const [updatedCompany] = await db.select().from(companies).where(eq(companies.id, companyId));
      const teamCount = await db.select().from(teamMembers).where(eq(teamMembers.companyId, companyId));
      const ccCount = await db.select().from(costCodes).where(eq(costCodes.companyId, companyId));

      res.json({
        message: "Onboarding completed successfully",
        company: updatedCompany,
        teamCount: teamCount.length,
        costCodeCount: ccCount.length,
      });
    } catch (err) {
      console.error("Onboarding complete error:", err);
      res.status(500).json({ error: "Internal server error during onboarding." });
    }
  },
);

// ─── GET /api/auth/me ────────────────────────────────────

router.get("/me", authRequired, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { userId, companyId, userType } = req.auth!;

    const [company] = await db.select().from(companies).where(eq(companies.id, companyId));
    if (!company) {
      res.status(404).json({ error: "Company not found." });
      return;
    }

    const [subscription] = await db.select().from(subscriptions).where(eq(subscriptions.companyId, companyId));

    if (userType === "founder") {
      const [founder] = await db.select().from(founders).where(eq(founders.id, userId));
      if (!founder) {
        res.status(404).json({ error: "Founder not found." });
        return;
      }

      res.json({
        user: {
          id: founder.id,
          name: founder.name,
          email: founder.email,
          role: founder.position,
          userType: "founder",
        },
        company,
        subscription: subscription
          ? { plan: subscription.plan, status: subscription.status }
          : null,
      });
    } else {
      const [member] = await db.select().from(teamMembers).where(eq(teamMembers.id, userId));
      if (!member) {
        res.status(404).json({ error: "Team member not found." });
        return;
      }

      res.json({
        user: {
          id: member.id,
          name: member.name,
          email: member.email,
          role: member.role,
          userType: "team_member",
        },
        company,
        subscription: subscription
          ? { plan: subscription.plan, status: subscription.status }
          : null,
      });
    }
  } catch (err) {
    console.error("Me error:", err);
    res.status(500).json({ error: "Internal server error." });
  }
});

export default router;
