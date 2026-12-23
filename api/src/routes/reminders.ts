import { Router } from "express";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { currentUser } from "../auth/middleware.js";
import { findOwnedApplication, ownedApplicationIds } from "../auth/ownership.js";
import { db } from "../db/client.js";
import { applications, companies, reminders } from "../db/schema.js";
import { HttpError } from "../errors.js";
import { requireId } from "../http.js";

const reminderInput = z.object({
  dueOn: z.iso.date(),
  message: z.string().trim().min(1).max(500),
});

const reminderUpdate = z.object({
  done: z.boolean(),
});

const listQuery = z.object({
  status: z.enum(["open", "all"]).default("open"),
});

export const remindersRouter = Router();

remindersRouter.get("/reminders", async (req, res) => {
  const user = currentUser(req);
  const { status } = listQuery.parse(req.query);

  const conditions = [eq(companies.userId, user.id)];
  if (status === "open") conditions.push(isNull(reminders.doneAt));

  const rows = await db
    .select({
      reminder: reminders,
      roleTitle: applications.roleTitle,
      companyName: companies.name,
    })
    .from(reminders)
    .innerJoin(applications, eq(reminders.applicationId, applications.id))
    .innerJoin(companies, eq(applications.companyId, companies.id))
    .where(and(...conditions))
    .orderBy(asc(reminders.dueOn), asc(reminders.id));

  res.json(rows.map((r) => ({ ...r.reminder, roleTitle: r.roleTitle, companyName: r.companyName })));
});

remindersRouter.get("/applications/:applicationId/reminders", async (req, res) => {
  const user = currentUser(req);
  const applicationId = requireId(req.params.applicationId);

  if (!(await findOwnedApplication(user.id, applicationId))) {
    throw new HttpError(404, "Application not found");
  }

  const rows = await db
    .select()
    .from(reminders)
    .where(eq(reminders.applicationId, applicationId))
    .orderBy(desc(isNull(reminders.doneAt)), asc(reminders.dueOn), asc(reminders.id));

  res.json(rows);
});

remindersRouter.post("/applications/:applicationId/reminders", async (req, res) => {
  const user = currentUser(req);
  const applicationId = requireId(req.params.applicationId);
  const data = reminderInput.parse(req.body);

  if (!(await findOwnedApplication(user.id, applicationId))) {
    throw new HttpError(404, "Application not found");
  }

  const [created] = await db
    .insert(reminders)
    .values({ ...data, applicationId, source: "manual" })
    .returning();

  res.status(201).json(created);
});

remindersRouter.patch("/reminders/:id", async (req, res) => {
  const user = currentUser(req);
  const id = requireId(req.params.id);
  const { done } = reminderUpdate.parse(req.body);

  const [updated] = await db
    .update(reminders)
    .set({ doneAt: done ? new Date() : null })
    .where(and(eq(reminders.id, id), inArray(reminders.applicationId, ownedApplicationIds(user.id))))
    .returning();

  if (!updated) throw new HttpError(404, "Reminder not found");
  res.json(updated);
});

remindersRouter.delete("/reminders/:id", async (req, res) => {
  const user = currentUser(req);
  const id = requireId(req.params.id);

  const [deleted] = await db
    .delete(reminders)
    .where(and(eq(reminders.id, id), inArray(reminders.applicationId, ownedApplicationIds(user.id))))
    .returning({ id: reminders.id });

  if (!deleted) throw new HttpError(404, "Reminder not found");
  res.status(204).end();
});
