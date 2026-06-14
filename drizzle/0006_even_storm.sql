CREATE TABLE "cost_code_updates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cost_code_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"previous_forecast" varchar(50) DEFAULT '0' NOT NULL,
	"new_forecast" varchar(50) NOT NULL,
	"previous_cost_to_complete" varchar(50) DEFAULT '0' NOT NULL,
	"new_cost_to_complete" varchar(50) NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"updated_by_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_milestones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"planned_start_date" timestamp NOT NULL,
	"planned_end_date" timestamp NOT NULL,
	"actual_start_date" timestamp,
	"actual_end_date" timestamp,
	"progress" varchar(10) DEFAULT '0' NOT NULL,
	"weight" varchar(10) DEFAULT '0' NOT NULL,
	"status" varchar(20) DEFAULT 'not-started' NOT NULL,
	"sort_order" varchar(10) DEFAULT '0' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "variance_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"cost_code_id" uuid NOT NULL,
	"alert_type" varchar(20) NOT NULL,
	"threshold" varchar(10) NOT NULL,
	"budget_amount" varchar(50) NOT NULL,
	"current_forecast" varchar(50) NOT NULL,
	"variance_amount" varchar(50) NOT NULL,
	"root_cause" varchar(100) DEFAULT '' NOT NULL,
	"is_resolved" boolean DEFAULT false NOT NULL,
	"resolved_at" timestamp,
	"resolved_by_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cost_code_updates" ADD CONSTRAINT "cost_code_updates_cost_code_id_project_cost_codes_id_fk" FOREIGN KEY ("cost_code_id") REFERENCES "public"."project_cost_codes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cost_code_updates" ADD CONSTRAINT "cost_code_updates_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_milestones" ADD CONSTRAINT "project_milestones_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variance_alerts" ADD CONSTRAINT "variance_alerts_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variance_alerts" ADD CONSTRAINT "variance_alerts_cost_code_id_project_cost_codes_id_fk" FOREIGN KEY ("cost_code_id") REFERENCES "public"."project_cost_codes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "project_milestones_project_order_idx" ON "project_milestones" USING btree ("project_id","sort_order");