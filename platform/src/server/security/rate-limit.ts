import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";

/**
 * Fixed-window rate limiter stored in Postgres, so it works across all
 * serverless instances. Returns true when the call is allowed.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const db = await getDb();
  const res = await db.execute(sql`
    INSERT INTO rate_limits (key, count, window_start) VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   THEN 1 ELSE rate_limits.count + 1 END,
      window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   THEN now() ELSE rate_limits.window_start END
    RETURNING count`);
  const rows = (res as unknown as { rows: { count: number }[] }).rows;
  return Number(rows[0]?.count ?? 0) <= limit;
}

/** Clears a limiter, e.g. after a successful login. */
export async function resetRateLimit(key: string) {
  const db = await getDb();
  await db.execute(sql`DELETE FROM rate_limits WHERE key = ${key}`);
}

/** Housekeeping: drop windows older than a day. */
export async function pruneRateLimits() {
  const db = await getDb();
  await db.execute(sql`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`);
}
