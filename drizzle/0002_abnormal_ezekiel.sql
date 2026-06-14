DROP INDEX "team_members_email_company_idx";--> statement-breakpoint
ALTER TABLE "team_members" ADD COLUMN "password" varchar(255);--> statement-breakpoint
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_email_unique" UNIQUE("email");