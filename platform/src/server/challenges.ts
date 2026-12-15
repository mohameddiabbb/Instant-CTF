import "server-only";
import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { challenges, environments, flags, hints, hintUnlocks, solves, submissions } from "@/db/schema";
import { matchesAnyFlag } from "./flags";
import { rateLimit } from "./security/rate-limit";
import { ctfPhase, getSettings } from "./settings";

/** Columns safe to send to students. Flags and instructor notes are never selected here. */
const publicChallengeColumns = {
  id: challenges.id,
  slug: challenges.slug,
  name: challenges.name,
  category: challenges.category,
  difficulty: challenges.difficulty,
  value: challenges.value,
  description: challenges.description,
  environmentId: challenges.environmentId,
  sortOrder: challenges.sortOrder,
};

export const CATEGORY_ORDER = ["Web", "Network", "Server"];

export async function listChallengesForUser(userId: number) {
  const db = await getDb();
  const rows = await db
    .select({
      ...publicChallengeColumns,
      solvedAt: solves.createdAt,
      solveCount: sql<number>`(SELECT COUNT(*)::int FROM solves s2 JOIN users u2 ON u2.id = s2.user_id
                                WHERE s2.challenge_id = "challenges"."id" AND u2.role = 'student' AND u2.banned = false)`,
    })
    .from(challenges)
    .leftJoin(solves, and(eq(solves.challengeId, challenges.id), eq(solves.userId, userId)))
    .where(eq(challenges.state, "visible"))
    .orderBy(asc(challenges.sortOrder), asc(challenges.id));
  return rows;
}

export async function getChallengeForUser(slug: string, userId: number) {
  const db = await getDb();
  const [row] = await db
    .select({ ...publicChallengeColumns, solvedAt: solves.createdAt })
    .from(challenges)
    .leftJoin(solves, and(eq(solves.challengeId, challenges.id), eq(solves.userId, userId)))
    .where(and(eq(challenges.slug, slug), eq(challenges.state, "visible")))
    .limit(1);
  if (!row) return null;

  const hintRows = await db
    .select({ id: hints.id, title: hints.title, cost: hints.cost, content: hints.content, unlockedAt: hintUnlocks.createdAt })
    .from(hints)
    .leftJoin(hintUnlocks, and(eq(hintUnlocks.hintId, hints.id), eq(hintUnlocks.userId, userId)))
    .where(eq(hints.challengeId, row.id))
    .orderBy(asc(hints.sortOrder), asc(hints.id));
  // Hint text is only sent once it is unlocked (free hints are unlocked on request too).
  const hintList = hintRows.map((h) => ({
    id: h.id,
    title: h.title,
    cost: h.cost,
    unlocked: !!h.unlockedAt,
    content: h.unlockedAt ? h.content : null,
  }));

  const env = row.environmentId
    ? (await db.select().from(environments).where(eq(environments.id, row.environmentId)).limit(1))[0] ?? null
    : null;

  const [{ n: attempts }] = await db
    .select({ n: count() })
    .from(submissions)
    .where(and(eq(submissions.challengeId, row.id), eq(submissions.userId, userId)));

  const [{ n: solveCount }] = await db
    .select({ n: count() })
    .from(solves)
    .where(eq(solves.challengeId, row.id));

  return { challenge: row, hints: hintList, environment: env, attempts, solveCount };
}

export type SubmitOutcome =
  | { status: "correct"; points: number }
  | { status: "already-solved" }
  | { status: "incorrect" }
  | { status: "rate-limited" }
  | { status: "closed"; reason: string }
  | { status: "not-found" };

/** Server-side flag validation. The submitted value is never echoed back. */
export async function submitFlag(opts: {
  userId: number;
  isAdmin: boolean;
  slug: string;
  flag: string;
  ip: string;
}): Promise<SubmitOutcome> {
  const db = await getDb();
  const s = await getSettings();
  const phase = ctfPhase(s);
  if (!opts.isAdmin && phase !== "running") {
    return { status: "closed", reason: phase === "not-started" ? "The CTF has not started yet." : "The CTF has ended." };
  }

  const [ch] = await db
    .select({ id: challenges.id, value: challenges.value })
    .from(challenges)
    .where(and(eq(challenges.slug, opts.slug), opts.isAdmin ? sql`true` : eq(challenges.state, "visible")))
    .limit(1);
  if (!ch) return { status: "not-found" };

  const [already] = await db
    .select({ id: solves.id })
    .from(solves)
    .where(and(eq(solves.userId, opts.userId), eq(solves.challengeId, ch.id)))
    .limit(1);
  if (already) return { status: "already-solved" };

  // Brute-force protection: every attempt counts towards a per-user window;
  // the limit is the CTFd-style "wrong submissions per minute".
  const allowed = await rateLimit(`submit:${opts.userId}`, Math.max(1, s.wrongSubmissionsPerMinute), 60);
  if (!allowed) return { status: "rate-limited" };

  const stored = await db
    .select({ digest: flags.digest, caseSensitive: flags.caseSensitive })
    .from(flags)
    .where(eq(flags.challengeId, ch.id));
  const correct = stored.length > 0 && matchesAnyFlag(opts.flag, stored);

  await db.insert(submissions).values({
    userId: opts.userId,
    challengeId: ch.id,
    correct,
    provided: correct ? null : opts.flag.slice(0, 200),
    ip: opts.ip,
  });

  if (!correct) return { status: "incorrect" };

  // The unique index makes double submits (two tabs, retries) safe.
  const inserted = await db
    .insert(solves)
    .values({ userId: opts.userId, challengeId: ch.id })
    .onConflictDoNothing()
    .returning({ id: solves.id });
  if (inserted.length === 0) return { status: "already-solved" };
  return { status: "correct", points: ch.value };
}

export async function unlockHint(userId: number, hintId: number) {
  const db = await getDb();
  const [h] = await db
    .select({ id: hints.id, cost: hints.cost, state: challenges.state })
    .from(hints)
    .innerJoin(challenges, eq(challenges.id, hints.challengeId))
    .where(eq(hints.id, hintId))
    .limit(1);
  if (!h || h.state !== "visible") return false;
  await db.insert(hintUnlocks).values({ userId, hintId, cost: h.cost }).onConflictDoNothing();
  return true;
}

export async function userSolves(userId: number) {
  const db = await getDb();
  return db
    .select({
      slug: challenges.slug,
      name: challenges.name,
      category: challenges.category,
      value: challenges.value,
      solvedAt: solves.createdAt,
    })
    .from(solves)
    .innerJoin(challenges, eq(challenges.id, solves.challengeId))
    .where(eq(solves.userId, userId))
    .orderBy(asc(solves.createdAt));
}

export async function hintCostFor(userIds: number[]) {
  if (userIds.length === 0) return new Map<number, number>();
  const db = await getDb();
  const rows = await db
    .select({ userId: hintUnlocks.userId, cost: sql<number>`SUM(${hintUnlocks.cost})::int` })
    .from(hintUnlocks)
    .where(inArray(hintUnlocks.userId, userIds))
    .groupBy(hintUnlocks.userId);
  return new Map(rows.map((r) => [r.userId, Number(r.cost)]));
}

/** Web, Network, Server first (the original event order), then anything else alphabetically. */
export function sortCategories(cats: Iterable<string>) {
  const rank = (c: string) => {
    const i = CATEGORY_ORDER.indexOf(c);
    return i < 0 ? 99 : i;
  };
  return [...new Set(cats)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}
