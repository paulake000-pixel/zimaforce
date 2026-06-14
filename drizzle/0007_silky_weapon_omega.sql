CREATE TABLE "payment_app_line_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payment_app_id" uuid NOT NULL,
	"description" text NOT NULL,
	"boq_ref" varchar(50) DEFAULT '' NOT NULL,
	"submitted_qty" varchar(50) DEFAULT '0' NOT NULL,
	"unit_rate" varchar(50) DEFAULT '0' NOT NULL,
	"submitted_value" varchar(50) DEFAULT '0' NOT NULL,
	"certified_qty" varchar(50) DEFAULT '0' NOT NULL,
	"certified_value" varchar(50) DEFAULT '0' NOT NULL,
	"qs_approved_value" varchar(50) DEFAULT '0' NOT NULL,
	"site_notes" text DEFAULT '' NOT NULL,
	"qs_notes" text DEFAULT '' NOT NULL,
	"sort_order" varchar(10) DEFAULT '0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"award_id" uuid NOT NULL,
	"subcontractor_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"claim_period" varchar(50) NOT NULL,
	"submitted_amount" varchar(50) DEFAULT '0' NOT NULL,
	"certified_amount" varchar(50) DEFAULT '0' NOT NULL,
	"qs_approved_amount" varchar(50) DEFAULT '0' NOT NULL,
	"retention_withheld" varchar(50) DEFAULT '0' NOT NULL,
	"net_payment" varchar(50) DEFAULT '0' NOT NULL,
	"status" varchar(20) DEFAULT 'submitted' NOT NULL,
	"site_manager_notes" text DEFAULT '' NOT NULL,
	"qs_notes" text DEFAULT '' NOT NULL,
	"payment_voucher_id" varchar(100) DEFAULT '' NOT NULL,
	"paid_at" timestamp,
	"supporting_docs" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "retention_balances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"award_id" uuid NOT NULL,
	"subcontractor_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"total_retained" varchar(50) DEFAULT '0' NOT NULL,
	"first_moiety_released" boolean DEFAULT false NOT NULL,
	"first_moiety_amount" varchar(50) DEFAULT '0' NOT NULL,
	"first_moiety_released_at" timestamp,
	"final_retention_released" boolean DEFAULT false NOT NULL,
	"final_release_amount" varchar(50) DEFAULT '0' NOT NULL,
	"final_release_at" timestamp,
	"dlp_end_date" timestamp,
	"practical_completion_date" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subcontract_awards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"subcontractor_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"cost_code_id" uuid,
	"scope" text DEFAULT '' NOT NULL,
	"contract_sum" varchar(50) DEFAULT '0' NOT NULL,
	"start_date" timestamp NOT NULL,
	"end_date" timestamp NOT NULL,
	"payment_terms" varchar(100) DEFAULT '30' NOT NULL,
	"retention_pct" varchar(10) DEFAULT '5' NOT NULL,
	"liquidated_damages_rate" varchar(50) DEFAULT '0' NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"digitally_accepted" boolean DEFAULT false NOT NULL,
	"accepted_at" timestamp,
	"documents" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subcontractor_ratings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"subcontractor_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"award_id" uuid NOT NULL,
	"quality_score" varchar(10) DEFAULT '0' NOT NULL,
	"programme_score" varchar(10) DEFAULT '0' NOT NULL,
	"safety_score" varchar(10) DEFAULT '0' NOT NULL,
	"responsiveness_score" varchar(10) DEFAULT '0' NOT NULL,
	"overall_score" varchar(10) DEFAULT '0' NOT NULL,
	"comments" text DEFAULT '' NOT NULL,
	"rated_by_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subcontractors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"registration_number" varchar(100) DEFAULT '' NOT NULL,
	"tax_id" varchar(100) DEFAULT '' NOT NULL,
	"vat_trn" varchar(100) DEFAULT '' NOT NULL,
	"bank_name" varchar(255) DEFAULT '' NOT NULL,
	"bank_account_number" varchar(100) DEFAULT '' NOT NULL,
	"bank_account_verified" boolean DEFAULT false NOT NULL,
	"trade_classifications" text DEFAULT '' NOT NULL,
	"geographic_coverage" text DEFAULT '' NOT NULL,
	"insurance_certificate_expiry" timestamp,
	"insurance_provider" varchar(255) DEFAULT '' NOT NULL,
	"safety_record" text DEFAULT '' NOT NULL,
	"incident_history" text DEFAULT '' NOT NULL,
	"performance_score" varchar(10) DEFAULT '0' NOT NULL,
	"approval_status" varchar(20) DEFAULT 'pending' NOT NULL,
	"contact_person" varchar(255) DEFAULT '' NOT NULL,
	"email" varchar(255) DEFAULT '' NOT NULL,
	"phone" varchar(50) DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "variation_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"award_id" uuid NOT NULL,
	"subcontractor_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"reason" varchar(100) DEFAULT '' NOT NULL,
	"submitted_value" varchar(50) DEFAULT '0' NOT NULL,
	"agreed_value" varchar(50) DEFAULT '0' NOT NULL,
	"status" varchar(20) DEFAULT 'submitted' NOT NULL,
	"qs_notes" text DEFAULT '' NOT NULL,
	"dispute_notes" text DEFAULT '' NOT NULL,
	"supporting_drawings" text DEFAULT '' NOT NULL,
	"rate_buildup" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "payment_app_line_items" ADD CONSTRAINT "payment_app_line_items_payment_app_id_payment_applications_id_fk" FOREIGN KEY ("payment_app_id") REFERENCES "public"."payment_applications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_applications" ADD CONSTRAINT "payment_applications_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_applications" ADD CONSTRAINT "payment_applications_award_id_subcontract_awards_id_fk" FOREIGN KEY ("award_id") REFERENCES "public"."subcontract_awards"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_applications" ADD CONSTRAINT "payment_applications_subcontractor_id_subcontractors_id_fk" FOREIGN KEY ("subcontractor_id") REFERENCES "public"."subcontractors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_applications" ADD CONSTRAINT "payment_applications_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retention_balances" ADD CONSTRAINT "retention_balances_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retention_balances" ADD CONSTRAINT "retention_balances_award_id_subcontract_awards_id_fk" FOREIGN KEY ("award_id") REFERENCES "public"."subcontract_awards"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retention_balances" ADD CONSTRAINT "retention_balances_subcontractor_id_subcontractors_id_fk" FOREIGN KEY ("subcontractor_id") REFERENCES "public"."subcontractors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retention_balances" ADD CONSTRAINT "retention_balances_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcontract_awards" ADD CONSTRAINT "subcontract_awards_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcontract_awards" ADD CONSTRAINT "subcontract_awards_subcontractor_id_subcontractors_id_fk" FOREIGN KEY ("subcontractor_id") REFERENCES "public"."subcontractors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcontract_awards" ADD CONSTRAINT "subcontract_awards_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcontract_awards" ADD CONSTRAINT "subcontract_awards_cost_code_id_project_cost_codes_id_fk" FOREIGN KEY ("cost_code_id") REFERENCES "public"."project_cost_codes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcontractor_ratings" ADD CONSTRAINT "subcontractor_ratings_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcontractor_ratings" ADD CONSTRAINT "subcontractor_ratings_subcontractor_id_subcontractors_id_fk" FOREIGN KEY ("subcontractor_id") REFERENCES "public"."subcontractors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcontractor_ratings" ADD CONSTRAINT "subcontractor_ratings_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcontractor_ratings" ADD CONSTRAINT "subcontractor_ratings_award_id_subcontract_awards_id_fk" FOREIGN KEY ("award_id") REFERENCES "public"."subcontract_awards"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subcontractors" ADD CONSTRAINT "subcontractors_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variation_orders" ADD CONSTRAINT "variation_orders_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variation_orders" ADD CONSTRAINT "variation_orders_award_id_subcontract_awards_id_fk" FOREIGN KEY ("award_id") REFERENCES "public"."subcontract_awards"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variation_orders" ADD CONSTRAINT "variation_orders_subcontractor_id_subcontractors_id_fk" FOREIGN KEY ("subcontractor_id") REFERENCES "public"."subcontractors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variation_orders" ADD CONSTRAINT "variation_orders_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "retention_award_idx" ON "retention_balances" USING btree ("award_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subcontract_awards_project_idx" ON "subcontract_awards" USING btree ("project_id","subcontractor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subcontractors_company_name_idx" ON "subcontractors" USING btree ("company_id","name");