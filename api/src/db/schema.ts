import { sql } from "drizzle-orm";
import {
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

export const applicationStatus = pgEnum("application_status", [
  "applied",
  "screening",
  "interview",
  "offer",
  "rejected",
]);

// What kind of role it is. Drives the colour coding on the board and the job-type filter.
export const jobType = pgEnum("job_type", [
  "software_engineering",
  "product_management",
  "data",
  "design",
  "devops",
  "qa",
  "other",
]);

export const reminderSource = pgEnum("reminder_source", ["manual", "auto"]);

export const aiAnalysisKind = pgEnum("ai_analysis_kind", [
  "fit_analysis",
  "cv_tailor",
  "interview_prep",
]);

export const users = pgTable(
  "users",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    email: varchar("email", { length: 320 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    cvText: text("cv_text"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // Unique on lower(email): case-insensitive even for writes that skip the API's lowercasing.
  (table) => [uniqueIndex("users_email_lower_idx").on(sql`lower(${table.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

export const companies = pgTable(
  "companies",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 200 }).notNull(),
    website: varchar("website", { length: 500 }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("companies_user_id_idx").on(table.userId)],
);

export const applications = pgTable(
  "applications",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "restrict" }),
    roleTitle: varchar("role_title", { length: 200 }).notNull(),
    jobType: jobType("job_type"),
    jobUrl: varchar("job_url", { length: 1000 }),
    jobDescription: text("job_description"),
    status: applicationStatus("status").notNull().default("applied"),
    appliedAt: date("applied_at"),
    cvVersion: varchar("cv_version", { length: 100 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // Composite indexes match the real queries: rows are always reached through a company,
  // then filtered by status or sorted by creation time. Both also serve plain company_id lookups.
  (table) => [
    index("applications_company_status_idx").on(table.companyId, table.status),
    index("applications_company_created_idx").on(table.companyId, table.createdAt),
  ],
);

export const contacts = pgTable(
  "contacts",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 200 }).notNull(),
    role: varchar("role", { length: 200 }),
    email: varchar("email", { length: 320 }),
    linkedinUrl: varchar("linkedin_url", { length: 500 }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("contacts_company_id_idx").on(table.companyId)],
);

export const notes = pgTable(
  "notes",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    applicationId: integer("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("notes_application_id_created_at_idx").on(table.applicationId, table.createdAt)],
);

export const reminders = pgTable(
  "reminders",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    applicationId: integer("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    dueOn: date("due_on").notNull(),
    message: varchar("message", { length: 500 }).notNull(),
    source: reminderSource("source").notNull().default("manual"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("reminders_application_id_idx").on(table.applicationId),
    // At most one open automatic reminder per application. The reminders worker relies on this
    // constraint (INSERT ... ON CONFLICT DO NOTHING), so running it twice never duplicates reminders.
    uniqueIndex("reminders_one_open_auto_idx")
      .on(table.applicationId)
      .where(sql`${table.source} = 'auto' AND ${table.doneAt} IS NULL`),
  ],
);

export const aiAnalyses = pgTable(
  "ai_analyses",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    applicationId: integer("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    kind: aiAnalysisKind("kind").notNull(),
    result: jsonb("result").notNull(),
    model: varchar("model", { length: 100 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ai_analyses_application_kind_idx").on(table.applicationId, table.kind, table.createdAt)],
);
