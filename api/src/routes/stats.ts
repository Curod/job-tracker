import { Router } from "express";
import { sql } from "drizzle-orm";
import { currentUser } from "../auth/middleware.js";
import { db } from "../db/client.js";
import { applicationStatus } from "../db/schema.js";

export const statsRouter = Router();

/**
 * Pipeline counts and response rate per CV version.
 * "Responded" means the company reacted in any way: anything past "applied", rejections included.
 * The aggregation runs in SQL (GROUP BY + FILTER), so only a handful of rows leave the database.
 */
statsRouter.get("/stats", async (req, res) => {
  const user = currentUser(req);

  const byStatusResult = await db.execute<{ status: string; count: number }>(sql`
    SELECT a.status, count(*)::int AS count
    FROM applications a
    JOIN companies c ON c.id = a.company_id
    WHERE c.user_id = ${user.id}
    GROUP BY a.status
  `);

  const byCvResult = await db.execute<{ cv_version: string | null; total: number; responded: number }>(sql`
    SELECT a.cv_version,
           count(*)::int AS total,
           count(*) FILTER (WHERE a.status <> 'applied')::int AS responded
    FROM applications a
    JOIN companies c ON c.id = a.company_id
    WHERE c.user_id = ${user.id}
    GROUP BY a.cv_version
    ORDER BY total DESC, a.cv_version NULLS LAST
  `);

  const byStatus = Object.fromEntries(applicationStatus.enumValues.map((s) => [s, 0])) as Record<
    (typeof applicationStatus.enumValues)[number],
    number
  >;
  for (const row of byStatusResult.rows) {
    byStatus[row.status as keyof typeof byStatus] = row.count;
  }

  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
  const responded = total - byStatus.applied;

  res.json({
    total,
    responseRate: total === 0 ? null : responded / total,
    byStatus,
    byCvVersion: byCvResult.rows.map((row) => ({
      cvVersion: row.cv_version,
      total: row.total,
      responded: row.responded,
      responseRate: row.responded / row.total,
    })),
  });
});
