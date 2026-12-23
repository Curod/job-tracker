import type { NextFunction, Request, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { HttpError } from "./errors.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Limits login and sign-up attempts per client IP.
 * Both endpoints run Argon2, which is deliberately expensive, so without a limit they invite
 * online password guessing and cheap CPU exhaustion.
 */
export function authRateLimiter(limit: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: "Too many attempts. Please wait a few minutes and try again." });
    },
  });
}

/**
 * Defense in depth against CSRF, on top of SameSite=Lax cookies and JSON-only bodies:
 * a state-changing request that carries an Origin header must come from our own site.
 * Browsers always send Origin on cross-site POST/PATCH/DELETE, so a forged request is refused.
 * Requests without Origin (curl, server-to-server) carry no browser cookies to abuse.
 */
export function requireSameOrigin(appOrigin: string | undefined) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!appOrigin || SAFE_METHODS.has(req.method)) return next();

    const origin = req.get("origin");
    if (origin !== undefined && origin !== appOrigin) {
      throw new HttpError(403, "Cross-origin request refused");
    }
    next();
  };
}
