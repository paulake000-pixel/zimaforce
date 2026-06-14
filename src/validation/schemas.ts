import { z } from "zod";

// ─── Signup ───────────────────────────────────────────────

export const signupSchema = z.object({
  plan: z.enum(["starter", "growth", "scale"]).describe("Please select a plan."),
  company: z.object({
    name: z
      .string()
      .min(2, "Company legal name must be at least 2 characters.")
      .max(255, "Company legal name must be under 255 characters."),
    tradeLicenceNumber: z.string().min(1, "Trade licence number is required."),
    licenceIssuingAuthority: z.string().min(1, "Issuing authority is required."),
    tradeLicenceExpiryDate: z.string().min(1, "Trade licence expiry date is required."),
    vatTrn: z.string().optional().default(""),
    corporateTaxNumber: z.string().optional().default(""),
    emirate: z.string().min(1, "Emirate is required."),
    companyStructure: z.string().min(1, "Company structure is required."),
    phone: z.string().min(1, "Phone number is required."),
    size: z.string().optional().default(""),
  }),
  founder: z.object({
    name: z
      .string()
      .min(2, "Full name must be at least 2 characters.")
      .max(255, "Full name must be under 255 characters."),
    position: z.string().min(1, "Position is required."),
    email: z
      .string()
      .email("Please enter a valid email address.")
      .max(255, "Email must be under 255 characters."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be under 128 characters."),
  }),
  preferences: z.object({
    projectCount: z.string().optional().default(""),
    heardFrom: z.string().optional().default(""),
    needsDataImport: z.boolean().optional().default(false),
  }),
});

// ─── Login ────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

// ─── Onboarding ──────────────────────────────────────────

export const onboardingSchema = z.object({
  companyProfile: z.object({
    name: z
      .string()
      .min(2, "Company name is required.")
      .max(255),
    address: z
      .string()
      .min(5, "Address must be at least 5 characters."),
    city: z
      .string()
      .min(2, "City is required."),
    website: z.string().optional().default(""),
    tradeLicenceExpiryDate: z.string().optional().default(""),
    vatTrn: z.string().optional().default(""),
    corporateTaxNumber: z.string().optional().default(""),
  }),
  teamMembers: z
    .array(
      z.object({
        name: z.string().min(1, "Team member name is required."),
        email: z.string().email("Please enter a valid email."),
        role: z.string().optional().default(""),
      }),
    )
    .optional()
    .default([]),
  selectedCostCodes: z.array(z.string()).optional().default([]),
});

// ─── Inferred types ──────────────────────────────────────

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
