CREATE TYPE "ai_analysis_kind" AS ENUM('fit_analysis', 'cv_tailor', 'interview_prep');--> statement-breakpoint
CREATE TYPE "reminder_source" AS ENUM('manual', 'auto');--> statement-breakpoint
CREATE TABLE "ai_analyses" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "ai_analyses_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"application_id" integer NOT NULL,
	"kind" "ai_analysis_kind" NOT NULL,
	"result" jsonb NOT NULL,
	"model" varchar(100) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminders" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reminders_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"application_id" integer NOT NULL,
	"due_on" date NOT NULL,
	"message" varchar(500) NOT NULL,
	"source" "reminder_source" DEFAULT 'manual'::"reminder_source" NOT NULL,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_email_key";--> statement-breakpoint
DROP INDEX "applications_company_id_idx";--> statement-breakpoint
DROP INDEX "applications_status_idx";--> statement-breakpoint
ALTER TABLE "applications" ADD COLUMN "job_description" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "cv_text" text;--> statement-breakpoint
CREATE INDEX "ai_analyses_application_kind_idx" ON "ai_analyses" ("application_id","kind","created_at");--> statement-breakpoint
CREATE INDEX "applications_company_status_idx" ON "applications" ("company_id","status");--> statement-breakpoint
CREATE INDEX "applications_company_created_idx" ON "applications" ("company_id","created_at");--> statement-breakpoint
CREATE INDEX "reminders_application_id_idx" ON "reminders" ("application_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reminders_one_open_auto_idx" ON "reminders" ("application_id") WHERE "source" = 'auto' AND "done_at" IS NULL;--> statement-breakpoint
CREATE INDEX "sessions_expires_at_idx" ON "sessions" ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_idx" ON "users" (lower("email"));--> statement-breakpoint
ALTER TABLE "ai_analyses" ADD CONSTRAINT "ai_analyses_application_id_applications_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_application_id_applications_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE;