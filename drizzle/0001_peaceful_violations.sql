CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"email" varchar(255) DEFAULT '' NOT NULL,
	"phone" varchar(50) DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"city" varchar(100) DEFAULT '' NOT NULL,
	"country" varchar(100) DEFAULT '' NOT NULL,
	"tax_id" varchar(100) DEFAULT '' NOT NULL,
	"contact_person" varchar(255) DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"company_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"reference" varchar(100) NOT NULL,
	"location" varchar(255) NOT NULL,
	"start_date" timestamp NOT NULL,
	"completion_date" timestamp NOT NULL,
	"contract_type" varchar(50) NOT NULL,
	"contract_value" varchar(50) NOT NULL,
	"currency" varchar(10) DEFAULT 'USD' NOT NULL,
	"tax_treatment" varchar(50) DEFAULT '' NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"rag_status" varchar(10) DEFAULT 'green' NOT NULL,
	"budget_total" varchar(50) DEFAULT '0' NOT NULL,
	"committed_cost" varchar(50) DEFAULT '0' NOT NULL,
	"actual_cost" varchar(50) DEFAULT '0' NOT NULL,
	"forecast_cost" varchar(50) DEFAULT '0' NOT NULL,
	"billed_to_date" varchar(50) DEFAULT '0' NOT NULL,
	"received_to_date" varchar(50) DEFAULT '0' NOT NULL,
	"client_id" uuid,
	"client_name" varchar(255) DEFAULT '' NOT NULL,
	"project_manager_id" uuid,
	"project_manager_name" varchar(255) DEFAULT '' NOT NULL,
	"quantity_surveyor_id" uuid,
	"quantity_surveyor_name" varchar(255) DEFAULT '' NOT NULL,
	"entity_id" varchar(100) DEFAULT '' NOT NULL,
	"company_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_project_manager_id_team_members_id_fk" FOREIGN KEY ("project_manager_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_quantity_surveyor_id_team_members_id_fk" FOREIGN KEY ("quantity_surveyor_id") REFERENCES "public"."team_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;