import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ─── Companies ────────────────────────────────────────────

export const companies = pgTable("companies", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  tradeLicenceNumber: varchar("trade_licence_number", { length: 100 })
    .default("")
    .notNull(),
  licenceIssuingAuthority: varchar("licence_issuing_authority", { length: 100 })
    .default("")
    .notNull(),
  tradeLicenceExpiryDate: timestamp("trade_licence_expiry_date"),
  vatTrn: varchar("vat_trn", { length: 100 }).default("").notNull(),
  corporateTaxNumber: varchar("corporate_tax_number", { length: 50 })
    .default("")
    .notNull(),
  country: varchar("country", { length: 100 })
    .default("United Arab Emirates")
    .notNull(),
  phone: varchar("phone", { length: 50 }).notNull(),
  size: varchar("size", { length: 50 }).default("").notNull(),
  emirate: varchar("emirate", { length: 50 }).default("").notNull(),
  companyStructure: varchar("company_structure", { length: 50 })
    .default("")
    .notNull(),
  address: text("address").default("").notNull(),
  city: varchar("city", { length: 100 }).default("").notNull(),
  currency: varchar("currency", { length: 10 }).default("AED").notNull(),
  fiscalYearStart: varchar("fiscal_year_start", { length: 50 })
    .default("January")
    .notNull(),
  website: varchar("website", { length: 255 }).default("").notNull(),
  onboardingComplete: boolean("onboarding_complete").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Founders ─────────────────────────────────────────────

export const founders = pgTable("founders", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  position: varchar("position", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Team Members ─────────────────────────────────────────

export const teamMembers = pgTable(
  "team_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    role: varchar("role", { length: 255 }).default("").notNull(),
    password: varchar("password", { length: 255 }),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    invitedAt: timestamp("invited_at").defaultNow().notNull(),
    acceptedAt: timestamp("accepted_at"),
  },
);

// ─── Cost Codes (company library) ─────────────────────────

export const costCodes = pgTable(
  "cost_codes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 20 }).notNull(),
    description: text("description").notNull(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
  },
  (table) => [
    uniqueIndex("cost_codes_code_company_idx").on(table.code, table.companyId),
  ],
);

// ─── Budget Versions (project budget revisions) ──────────

export const budgetVersions = pgTable(
  "budget_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    version: varchar("version", { length: 20 }).notNull(), // e.g. "v1", "v2", "v2.1"
    status: varchar("status", { length: 20 }).default("approved").notNull(), // draft | approved | rejected
    approvedById: uuid("approved_by_id"), // references user (founder or team_member)
    approvedAt: timestamp("approved_at"),
    notes: text("notes").default("").notNull(),
    isOriginal: boolean("is_original").default(true).notNull(),
    createdById: uuid("created_by_id"), // references user (founder or team_member)
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("budget_versions_project_version_idx").on(
      table.projectId,
      table.version,
    ),
  ],
);

// ─── Project Cost Codes (per-project budget line items) ──

export const projectCostCodes = pgTable(
  "project_cost_codes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    budgetVersionId: uuid("budget_version_id")
      .notNull()
      .references(() => budgetVersions.id),
    code: varchar("code", { length: 20 }).notNull(),
    description: text("description").notNull(),
    unit: varchar("unit", { length: 50 }).default("lump").notNull(),
    budgetQuantity: varchar("budget_quantity", { length: 50 })
      .default("0")
      .notNull(),
    unitRate: varchar("unit_rate", { length: 50 }).default("0").notNull(),
    budgetAmount: varchar("budget_amount", { length: 50 }).default("0").notNull(),
    committedCost: varchar("committed_cost", { length: 50 })
      .default("0")
      .notNull(),
    actualCost: varchar("actual_cost", { length: 50 }).default("0").notNull(),
    forecastCost: varchar("forecast_cost", { length: 50 })
      .default("0")
      .notNull(),
    isContingency: boolean("is_contingency").default(false).notNull(),
    sortOrder: varchar("sort_order", { length: 10 }).default("0").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("project_cc_version_code_idx").on(
      table.budgetVersionId,
      table.code,
    ),
  ],
);

// ─── Subscriptions ────────────────────────────────────────

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  plan: varchar("plan", { length: 50 }).notNull(),
  status: varchar("status", { length: 50 }).default("trial").notNull(),
  companyId: uuid("company_id")
    .notNull()
    .unique()
    .references(() => companies.id),
  startDate: timestamp("start_date").defaultNow().notNull(),
  endDate: timestamp("end_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Clients Register ─────────────────────────────────────

export const clients = pgTable("clients", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).default("").notNull(),
  phone: varchar("phone", { length: 50 }).default("").notNull(),
  address: text("address").default("").notNull(),
  city: varchar("city", { length: 100 }).default("").notNull(),
  country: varchar("country", { length: 100 }).default("").notNull(),
  taxId: varchar("tax_id", { length: 100 }).default("").notNull(),
  contactPerson: varchar("contact_person", { length: 255 })
    .default("")
    .notNull(),
  notes: text("notes").default("").notNull(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Projects ─────────────────────────────────────────────

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  reference: varchar("reference", { length: 100 }).notNull(),
  location: varchar("location", { length: 255 }).notNull(),
  startDate: timestamp("start_date").notNull(),
  completionDate: timestamp("completion_date").notNull(),
  contractType: varchar("contract_type", { length: 50 }).notNull(),
  contractValue: varchar("contract_value", { length: 50 }).notNull(), // stored as string to support phased/milestone JSON
  currency: varchar("currency", { length: 10 }).default("USD").notNull(),
  taxTreatment: varchar("tax_treatment", { length: 50 }).default("").notNull(),
  status: varchar("status", { length: 20 }).default("active").notNull(),
  ragStatus: varchar("rag_status", { length: 10 }).default("green").notNull(),
  budgetTotal: varchar("budget_total", { length: 50 }).default("0").notNull(),
  committedCost: varchar("committed_cost", { length: 50 })
    .default("0")
    .notNull(),
  actualCost: varchar("actual_cost", { length: 50 }).default("0").notNull(),
  forecastCost: varchar("forecast_cost", { length: 50 }).default("0").notNull(),
  billedToDate: varchar("billed_to_date", { length: 50 })
    .default("0")
    .notNull(),
  receivedToDate: varchar("received_to_date", { length: 50 })
    .default("0")
    .notNull(),
  clientId: uuid("client_id").references(() => clients.id),
  clientName: varchar("client_name", { length: 255 }).default("").notNull(),
  projectManagerId: uuid("project_manager_id").references(() => teamMembers.id),
  projectManagerName: varchar("project_manager_name", { length: 255 })
    .default("")
    .notNull(),
  quantitySurveyorId: uuid("quantity_surveyor_id").references(
    () => teamMembers.id,
  ),
  quantitySurveyorName: varchar("quantity_surveyor_name", { length: 255 })
    .default("")
    .notNull(),
  entityId: varchar("entity_id", { length: 100 }).default("").notNull(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Notifications ───────────────────────────────────────

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(), // references either founders or team_members
    userType: varchar("user_type", { length: 20 }).notNull(), // "founder" | "team_member"
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    type: varchar("type", { length: 50 }).notNull(), // e.g. "project_assignment", "budget_alert", etc.
    title: varchar("title", { length: 255 }).notNull(),
    message: text("message").default("").notNull(),
    link: varchar("link", { length: 255 }).default("").notNull(), // e.g. "/projects/abc123"
    isRead: boolean("is_read").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("notifications_user_unread_idx").on(table.userId, table.isRead, table.createdAt),
  ],
);

// ─── Project Milestones (for EVM & Gantt) ───────────────

export const projectMilestones = pgTable(
  "project_milestones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description").default("").notNull(),
    plannedStartDate: timestamp("planned_start_date").notNull(),
    plannedEndDate: timestamp("planned_end_date").notNull(),
    actualStartDate: timestamp("actual_start_date"),
    actualEndDate: timestamp("actual_end_date"),
    progress: varchar("progress", { length: 10 }).default("0").notNull(), // 0-100
    weight: varchar("weight", { length: 10 }).default("0").notNull(),      // % of total project weight for EVM
    status: varchar("status", { length: 20 }).default("not-started").notNull(), // not-started | in-progress | completed | delayed
    sortOrder: varchar("sort_order", { length: 10 }).default("0").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("project_milestones_project_order_idx").on(table.projectId, table.sortOrder),
  ],
);

// ─── Cost Code Updates (QS cost-to-complete estimates) ──

export const costCodeUpdates = pgTable(
  "cost_code_updates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    costCodeId: uuid("cost_code_id")
      .notNull()
      .references(() => projectCostCodes.id),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    previousForecast: varchar("previous_forecast", { length: 50 }).default("0").notNull(),
    newForecast: varchar("new_forecast", { length: 50 }).notNull(),
    previousCostToComplete: varchar("previous_cost_to_complete", { length: 50 }).default("0").notNull(),
    newCostToComplete: varchar("new_cost_to_complete", { length: 50 }).notNull(),
    reason: text("reason").default("").notNull(),
    updatedById: uuid("updated_by_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
);

// ─── Variance Alerts ─────────────────────────────────────

export const varianceAlerts = pgTable(
  "variance_alerts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    costCodeId: uuid("cost_code_id")
      .notNull()
      .references(() => projectCostCodes.id),
    alertType: varchar("alert_type", { length: 20 }).notNull(), // "amber" | "red"
    threshold: varchar("threshold", { length: 10 }).notNull(), // "80" | "100"
    budgetAmount: varchar("budget_amount", { length: 50 }).notNull(),
    currentForecast: varchar("current_forecast", { length: 50 }).notNull(),
    varianceAmount: varchar("variance_amount", { length: 50 }).notNull(),
    rootCause: varchar("root_cause", { length: 100 }).default("").notNull(), // design_change | scope_creep | market_price | error | other
    isResolved: boolean("is_resolved").default(false).notNull(),
    resolvedAt: timestamp("resolved_at"),
    resolvedById: uuid("resolved_by_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
);

// ─── Subcontractors Register ─────────────────────────────

export const subcontractors = pgTable(
  "subcontractors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    name: varchar("name", { length: 255 }).notNull(),
    registrationNumber: varchar("registration_number", { length: 100 }).default("").notNull(),
    taxId: varchar("tax_id", { length: 100 }).default("").notNull(),
    vatTrn: varchar("vat_trn", { length: 100 }).default("").notNull(),
    bankName: varchar("bank_name", { length: 255 }).default("").notNull(),
    bankAccountNumber: varchar("bank_account_number", { length: 100 }).default("").notNull(),
    bankAccountVerified: boolean("bank_account_verified").default(false).notNull(),
    tradeClassifications: text("trade_classifications").default("").notNull(), // comma-separated: civil,electrical,mechanical
    geographicCoverage: text("geographic_coverage").default("").notNull(),
    insuranceCertificateExpiry: timestamp("insurance_certificate_expiry"),
    insuranceProvider: varchar("insurance_provider", { length: 255 }).default("").notNull(),
    safetyRecord: text("safety_record").default("").notNull(),
    incidentHistory: text("incident_history").default("").notNull(),
    performanceScore: varchar("performance_score", { length: 10 }).default("0").notNull(), // 0-100
    approvalStatus: varchar("approval_status", { length: 20 }).default("pending").notNull(), // pending | approved | preferred | blacklisted
    contactPerson: varchar("contact_person", { length: 255 }).default("").notNull(),
    email: varchar("email", { length: 255 }).default("").notNull(),
    phone: varchar("phone", { length: 50 }).default("").notNull(),
    address: text("address").default("").notNull(),
    notes: text("notes").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("subcontractors_company_name_idx").on(table.companyId, table.name),
  ],
);

// ─── Subcontract Awards ─────────────────────────────────

export const subcontractAwards = pgTable(
  "subcontract_awards",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    subcontractorId: uuid("subcontractor_id")
      .notNull()
      .references(() => subcontractors.id),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    costCodeId: uuid("cost_code_id").references(() => projectCostCodes.id),
    scope: text("scope").default("").notNull(),
    contractSum: varchar("contract_sum", { length: 50 }).default("0").notNull(),
    startDate: timestamp("start_date").notNull(),
    endDate: timestamp("end_date").notNull(),
    paymentTerms: varchar("payment_terms", { length: 100 }).default("30").notNull(), // days
    retentionPct: varchar("retention_pct", { length: 10 }).default("5").notNull(),
    liquidatedDamagesRate: varchar("liquidated_damages_rate", { length: 50 }).default("0").notNull(),
    status: varchar("status", { length: 20 }).default("pending").notNull(), // pending | active | completed | terminated
    digitallyAccepted: boolean("digitally_accepted").default(false).notNull(),
    acceptedAt: timestamp("accepted_at"),
    documents: text("documents").default("").notNull(), // JSON array of document URLs
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("subcontract_awards_project_idx").on(table.projectId, table.subcontractorId),
  ],
);

// ─── Payment Applications ────────────────────────────────

export const paymentApplications = pgTable(
  "payment_applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    awardId: uuid("award_id")
      .notNull()
      .references(() => subcontractAwards.id),
    subcontractorId: uuid("subcontractor_id")
      .notNull()
      .references(() => subcontractors.id),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    claimPeriod: varchar("claim_period", { length: 50 }).notNull(), // e.g. "June 2026"
    submittedAmount: varchar("submitted_amount", { length: 50 }).default("0").notNull(),
    certifiedAmount: varchar("certified_amount", { length: 50 }).default("0").notNull(),
    qsApprovedAmount: varchar("qs_approved_amount", { length: 50 }).default("0").notNull(),
    retentionWithheld: varchar("retention_withheld", { length: 50 }).default("0").notNull(),
    netPayment: varchar("net_payment", { length: 50 }).default("0").notNull(),
    status: varchar("status", { length: 20 }).default("submitted").notNull(), // submitted | site_certified | qs_approved | payment_scheduled | paid
    siteManagerNotes: text("site_manager_notes").default("").notNull(),
    qsNotes: text("qs_notes").default("").notNull(),
    paymentVoucherId: varchar("payment_voucher_id", { length: 100 }).default("").notNull(),
    paidAt: timestamp("paid_at"),
    supportingDocs: text("supporting_docs").default("").notNull(), // JSON array
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
);

// ─── Payment Application Line Items ─────────────────────

export const paymentAppLineItems = pgTable(
  "payment_app_line_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    paymentAppId: uuid("payment_app_id")
      .notNull()
      .references(() => paymentApplications.id),
    description: text("description").notNull(),
    boqRef: varchar("boq_ref", { length: 50 }).default("").notNull(),
    submittedQty: varchar("submitted_qty", { length: 50 }).default("0").notNull(),
    unitRate: varchar("unit_rate", { length: 50 }).default("0").notNull(),
    submittedValue: varchar("submitted_value", { length: 50 }).default("0").notNull(),
    certifiedQty: varchar("certified_qty", { length: 50 }).default("0").notNull(),
    certifiedValue: varchar("certified_value", { length: 50 }).default("0").notNull(),
    qsApprovedValue: varchar("qs_approved_value", { length: 50 }).default("0").notNull(),
    siteNotes: text("site_notes").default("").notNull(),
    qsNotes: text("qs_notes").default("").notNull(),
    sortOrder: varchar("sort_order", { length: 10 }).default("0").notNull(),
  },
);

// ─── Retention Balances ──────────────────────────────────

export const retentionBalances = pgTable(
  "retention_balances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    awardId: uuid("award_id")
      .notNull()
      .references(() => subcontractAwards.id),
    subcontractorId: uuid("subcontractor_id")
      .notNull()
      .references(() => subcontractors.id),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    totalRetained: varchar("total_retained", { length: 50 }).default("0").notNull(),
    firstMoietyReleased: boolean("first_moiety_released").default(false).notNull(),
    firstMoietyAmount: varchar("first_moiety_amount", { length: 50 }).default("0").notNull(),
    firstMoietyReleasedAt: timestamp("first_moiety_released_at"),
    finalRetentionReleased: boolean("final_retention_released").default(false).notNull(),
    finalReleaseAmount: varchar("final_release_amount", { length: 50 }).default("0").notNull(),
    finalReleaseAt: timestamp("final_release_at"),
    dlpEndDate: timestamp("dlp_end_date"),
    practicalCompletionDate: timestamp("practical_completion_date"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("retention_award_idx").on(table.awardId),
  ],
);

// ─── Variation Orders ────────────────────────────────────

export const variationOrders = pgTable(
  "variation_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    awardId: uuid("award_id")
      .notNull()
      .references(() => subcontractAwards.id),
    subcontractorId: uuid("subcontractor_id")
      .notNull()
      .references(() => subcontractors.id),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description").default("").notNull(),
    reason: varchar("reason", { length: 100 }).default("").notNull(), // design_change | scope_change | site_condition | other
    submittedValue: varchar("submitted_value", { length: 50 }).default("0").notNull(),
    agreedValue: varchar("agreed_value", { length: 50 }).default("0").notNull(),
    status: varchar("status", { length: 20 }).default("submitted").notNull(), // submitted | under_review | agreed | disputed
    qsNotes: text("qs_notes").default("").notNull(),
    disputeNotes: text("dispute_notes").default("").notNull(),
    supportingDrawings: text("supporting_drawings").default("").notNull(),
    rateBuildUp: text("rate_buildup").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
);

// ─── Subcontractor Ratings (Performance) ────────────────

export const subcontractorRatings = pgTable(
  "subcontractor_ratings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id),
    subcontractorId: uuid("subcontractor_id")
      .notNull()
      .references(() => subcontractors.id),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    awardId: uuid("award_id")
      .notNull()
      .references(() => subcontractAwards.id),
    qualityScore: varchar("quality_score", { length: 10 }).default("0").notNull(), // 0-100
    programmeScore: varchar("programme_score", { length: 10 }).default("0").notNull(),
    safetyScore: varchar("safety_score", { length: 10 }).default("0").notNull(),
    responsivenessScore: varchar("responsiveness_score", { length: 10 }).default("0").notNull(),
    overallScore: varchar("overall_score", { length: 10 }).default("0").notNull(),
    comments: text("comments").default("").notNull(),
    ratedById: uuid("rated_by_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
);

// ─── Signup Preferences ───────────────────────────────────

export const signupPreferences = pgTable("signup_preferences", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectCount: varchar("project_count", { length: 50 }).default("").notNull(),
  heardFrom: varchar("heard_from", { length: 100 }).default("").notNull(),
  needsDataImport: boolean("needs_data_import").default(false).notNull(),
  companyId: uuid("company_id")
    .notNull()
    .unique()
    .references(() => companies.id),
});
