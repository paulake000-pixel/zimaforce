CREATE TABLE "budget_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"version" varchar(20) NOT NULL,
	"status" varchar(20) DEFAULT 'approved' NOT NULL,
	"approved_by_id" uuid,
	"approved_at" timestamp,
	"notes" text DEFAULT '' NOT NULL,
	"is_original" boolean DEFAULT true NOT NULL,
	"created_by_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_cost_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"budget_version_id" uuid NOT NULL,
	"code" varchar(20) NOT NULL,
	"description" text NOT NULL,
	"unit" varchar(50) DEFAULT 'lump' NOT NULL,
	"budget_quantity" varchar(50) DEFAULT '0' NOT NULL,
	"unit_rate" varchar(50) DEFAULT '0' NOT NULL,
	"budget_amount" varchar(50) DEFAULT '0' NOT NULL,
	"committed_cost" varchar(50) DEFAULT '0' NOT NULL,
	"actual_cost" varchar(50) DEFAULT '0' NOT NULL,
	"forecast_cost" varchar(50) DEFAULT '0' NOT NULL,
	"is_contingency" boolean DEFAULT false NOT NULL,
	"sort_order" varchar(10) DEFAULT '0' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "budget_versions" ADD CONSTRAINT "budget_versions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_versions" ADD CONSTRAINT "budget_versions_approved_by_id_team_members_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_cost_codes" ADD CONSTRAINT "project_cost_codes_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_cost_codes" ADD CONSTRAINT "project_cost_codes_budget_version_id_budget_versions_id_fk" FOREIGN KEY ("budget_version_id") REFERENCES "public"."budget_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "budget_versions_project_version_idx" ON "budget_versions" USING btree ("project_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "project_cc_version_code_idx" ON "project_cost_codes" USING btree ("budget_version_id","code");