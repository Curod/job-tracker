import { Router } from "express";
import { and, desc, eq } from "drizzle-orm";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { aiStatus, callAi } from "../ai/client.js";
import { currentUser } from "../auth/middleware.js";
import { db } from "../db/client.js";
import { aiAnalyses, aiAnalysisKind, applications, companies, users } from "../db/schema.js";
import { HttpError } from "../errors.js";
import { requireId } from "../http.js";

type AnalysisKind = (typeof aiAnalysisKind.enumValues)[number];

const SERVICE_PATHS: Record<AnalysisKind, string> = {
  fit_analysis: "/fit-analysis",
  cv_tailor: "/cv-tailor",
  interview_prep: "/interview-prep",
};

const NEEDS_CV: Record<AnalysisKind, boolean> = {
  fit_analysis: true,
  cv_tailor: true,
  interview_prep: false,
};

const kindSchema = z.enum(aiAnalysisKind.enumValues);

const parseJobInput = z.object({
  text: z.string().trim().min(20, "Paste the full job ad").max(50_000),
});

/** LLM calls cost money, so each user gets a budget, counted per user rather than per IP. */
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: () => Number(process.env.AI_RATE_LIMIT) || 30,
  keyGenerator: (req) => `user:${currentUser(req).id}`,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: "AI request limit reached. Please try again in an hour." });
  },
});

export const aiRouter = Router();

aiRouter.get("/ai/status", async (_req, res) => {
  res.json(await aiStatus());
});

aiRouter.post("/ai/parse-job", aiLimiter, async (req, res) => {
  const { text } = parseJobInput.parse(req.body);
  const { result, model } = await callAi("/parse-job", { text });
  res.json({ result, model });
});

aiRouter.get("/applications/:id/ai", async (req, res) => {
  const user = currentUser(req);
  const id = requireId(req.params.id);
  await loadOwnedApplication(user.id, id);

  // Latest analysis of each kind: DISTINCT ON keeps the first row per kind in the ORDER BY.
  const rows = await db
    .selectDistinctOn([aiAnalyses.kind])
    .from(aiAnalyses)
    .where(eq(aiAnalyses.applicationId, id))
    .orderBy(aiAnalyses.kind, desc(aiAnalyses.createdAt), desc(aiAnalyses.id));

  res.json(rows);
});

aiRouter.post<{ id: string; kind: string }>("/applications/:id/ai/:kind", aiLimiter, async (req, res) => {
  const user = currentUser(req);
  const id = requireId(req.params.id);
  const kind = kindSchema.parse(req.params.kind);

  const application = await loadOwnedApplication(user.id, id);
  if (!application.jobDescription?.trim()) {
    throw new HttpError(400, "Add the job description to this application first");
  }

  // Interview prep doesn't need a CV, but uses it when there is one to aim questions at your experience.
  const [profile] = await db.select({ cvText: users.cvText }).from(users).where(eq(users.id, user.id));
  const cvText = profile?.cvText ?? null;
  if (NEEDS_CV[kind] && !cvText) {
    throw new HttpError(400, "Add your CV on the Profile page first");
  }

  const { result, model } = await callAi(SERVICE_PATHS[kind], {
    jobDescription: application.jobDescription,
    roleTitle: application.roleTitle,
    companyName: application.companyName,
    cvText,
  });

  const [saved] = await db
    .insert(aiAnalyses)
    .values({ applicationId: id, kind, result, model })
    .returning();

  res.status(201).json(saved);
});

async function loadOwnedApplication(userId: number, applicationId: number) {
  const [row] = await db
    .select({
      id: applications.id,
      roleTitle: applications.roleTitle,
      jobDescription: applications.jobDescription,
      companyName: companies.name,
    })
    .from(applications)
    .innerJoin(companies, eq(applications.companyId, companies.id))
    .where(and(eq(applications.id, applicationId), eq(companies.userId, userId)));

  if (!row) throw new HttpError(404, "Application not found");
  return row;
}
