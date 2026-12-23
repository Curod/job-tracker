import { Router } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { currentUser } from "../auth/middleware.js";
import { db } from "../db/client.js";
import { users } from "../db/schema.js";

const cvInput = z.object({
  cvText: z.string().max(50_000).nullable(),
});

export const profileRouter = Router();

profileRouter.get("/profile", async (req, res) => {
  const user = currentUser(req);
  const [profile] = await db
    .select({ email: users.email, cvText: users.cvText })
    .from(users)
    .where(eq(users.id, user.id));
  res.json(profile);
});

profileRouter.put("/profile/cv", async (req, res) => {
  const user = currentUser(req);
  const { cvText } = cvInput.parse(req.body);
  const trimmed = cvText?.trim() || null;

  const [profile] = await db
    .update(users)
    .set({ cvText: trimmed })
    .where(eq(users.id, user.id))
    .returning({ email: users.email, cvText: users.cvText });

  res.json(profile);
});
