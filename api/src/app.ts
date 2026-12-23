import express from "express";
import cookieParser from "cookie-parser";
import { requireAuth } from "./auth/middleware.js";
import { pool } from "./db/client.js";
import { errorHandler, notFoundHandler } from "./errors.js";
import { aiRouter } from "./routes/ai.js";
import { applicationsRouter } from "./routes/applications.js";
import { authRouter } from "./routes/auth.js";
import { companiesRouter } from "./routes/companies.js";
import { contactsRouter } from "./routes/contacts.js";
import { notesRouter } from "./routes/notes.js";
import { profileRouter } from "./routes/profile.js";
import { remindersRouter } from "./routes/reminders.js";
import { statsRouter } from "./routes/stats.js";
import { authRateLimiter, requireSameOrigin } from "./security.js";

export type AppOptions = {
  /** Max login/sign-up attempts per IP per 15 minutes. */
  authRateLimit?: number;
  /** The site's own origin, e.g. https://jobs.example.com. Unset in local development. */
  appOrigin?: string;
  /** Number of reverse proxies in front of the API, so req.ip is the real client IP. */
  trustProxy?: number;
};

export function createApp(options: AppOptions = {}) {
  const {
    authRateLimit = Number(process.env.AUTH_RATE_LIMIT) || 20,
    appOrigin = process.env.APP_ORIGIN || undefined,
    trustProxy = Number(process.env.TRUST_PROXY) || 0,
  } = options;

  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", trustProxy);

  app.use(express.json({ limit: "150kb" }));
  app.use(cookieParser());
  app.use(requireSameOrigin(appOrigin));

  // Public routes
  app.get("/health", async (_req, res) => {
    try {
      await pool.query("SELECT 1");
      res.json({ status: "ok", database: "up" });
    } catch (err) {
      console.error("Database health check failed:", err);
      res.status(503).json({ status: "error", database: "down" });
    }
  });

  const limiter = authRateLimiter(authRateLimit);
  app.use(["/auth/login", "/auth/signup"], limiter);
  app.use(authRouter);

  // Everything below this line requires a logged-in user
  app.use(requireAuth);

  app.use("/companies", companiesRouter);
  app.use("/applications", applicationsRouter);
  app.use(contactsRouter);
  app.use(notesRouter);
  app.use(remindersRouter);
  app.use(aiRouter);
  app.use(profileRouter);
  app.use(statsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
