import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";

export type ScoreRow = {
  userId: number;
  username: string;
  displayName: string | null;
  score: number;
  solves: number;
  lastSolveAt: Date | null;
  rank: number;
};

type Opts = {
  /** Only count solves up to this moment (scoreboard freeze). */
  until?: Date | null;
  /** Include hidden users (admin view). */
  includeHidden?: boolean;
};

/**
 * Static scoring (as in the original CTFd setup): a solve is worth the
 * challenge's current value; unlocked hint costs are subtracted. Ranking is by
 * score, ties broken by who reached it first (earliest last solve), like CTFd.
 * Admins and banned users are never ranked.
 */
export async function getScoreboard(opts: Opts = {}): Promise<ScoreRow[]> {
  const db = await getDb();
  const until = opts.until ?? null;
  const untilIso = until ? until.toISOString() : null;
  const res = await db.execute(sql`
    WITH s AS (
      SELECT so.user_id, SUM(c.value)::int AS points, COUNT(*)::int AS n, MAX(so.created_at) AS last_at
      FROM solves so JOIN challenges c ON c.id = so.challenge_id
      WHERE (${untilIso}::timestamptz IS NULL OR so.created_at <= ${untilIso}::timestamptz)
      GROUP BY so.user_id
    ), h AS (
      SELECT user_id, SUM(cost)::int AS cost FROM hint_unlocks
      WHERE (${untilIso}::timestamptz IS NULL OR created_at <= ${untilIso}::timestamptz)
      GROUP BY user_id
    )
    SELECT u.id AS user_id, u.username, u.display_name,
           COALESCE(s.points, 0) - COALESCE(h.cost, 0) AS score,
           COALESCE(s.n, 0) AS solves, s.last_at
    FROM users u
    LEFT JOIN s ON s.user_id = u.id
    LEFT JOIN h ON h.user_id = u.id
    WHERE u.role = 'student' AND u.banned = false
      AND (${opts.includeHidden ?? false} OR u.hidden = false)
    ORDER BY score DESC, s.last_at ASC NULLS LAST, u.id ASC`);
  const rows = (res as unknown as { rows: Record<string, unknown>[] }).rows;
  let rank = 0;
  let prev: string | null = null;
  return rows.map((r, i) => {
    const key = `${r.score}|${r.last_at ?? ""}`;
    if (key !== prev) rank = i + 1;
    prev = key;
    return {
      userId: Number(r.user_id),
      username: String(r.username),
      displayName: (r.display_name as string | null) ?? null,
      score: Number(r.score),
      solves: Number(r.solves),
      lastSolveAt: r.last_at ? new Date(r.last_at as string) : null,
      rank,
    };
  });
}

export async function getUserStanding(userId: number, opts: Opts = {}) {
  const board = await getScoreboard({ ...opts, includeHidden: true });
  return { me: board.find((r) => r.userId === userId), total: board.length };
}
