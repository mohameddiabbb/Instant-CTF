import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { challenges, environments, hints, solves, submissions, users } from "@/db/schema";
import { getCurrentUser } from "@/server/auth/session";
import { getScoreboard } from "@/server/scoring";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

const esc = (v: unknown) => {
  const s = v instanceof Date ? v.toISOString() : String(v ?? "");
  // Neutralise spreadsheet formulas (CSV injection) and quote when needed.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const csv = (header: string[], rows: unknown[][]) => [header, ...rows].map((r) => r.map(esc).join(",")).join("\n") + "\n";

export async function GET(_req: Request, ctx: { params: Promise<{ kind: string }> }) {
  const me = await getCurrentUser();
  if (!me || me.role !== "admin") return new Response("Not found", { status: 404 });
  const { kind } = await ctx.params;
  const db = await getDb();
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

  if (kind === "scoreboard") {
    const board = await getScoreboard({ includeHidden: true });
    const body = csv(["rank", "username", "display_name", "points", "solves", "last_solve_utc"], board.map((r) => [r.rank, r.username, r.displayName, r.score, r.solves, r.lastSolveAt]));
    return file(body, `scoreboard-${stamp}.csv`, "text/csv");
  }
  if (kind === "submissions") {
    const rows = await db
      .select({ at: submissions.createdAt, user: users.username, ch: challenges.slug, correct: submissions.correct, provided: submissions.provided, ip: submissions.ip })
      .from(submissions)
      .innerJoin(users, eq(users.id, submissions.userId))
      .innerJoin(challenges, eq(challenges.id, submissions.challengeId))
      .orderBy(asc(submissions.createdAt));
    return file(csv(["time_utc", "username", "challenge", "correct", "typed_if_wrong", "ip"], rows.map((r) => [r.at, r.user, r.ch, r.correct, r.provided, r.ip])), `submissions-${stamp}.csv`, "text/csv");
  }
  if (kind === "backup") {
    // No password hashes and no flag fingerprints in exports.
    const data = {
      exportedAt: new Date().toISOString(),
      settings: await getSettings(),
      environments: await db.select().from(environments),
      challenges: await db.select().from(challenges),
      hints: await db.select().from(hints),
      users: await db.select({ id: users.id, username: users.username, email: users.email, displayName: users.displayName, role: users.role, hidden: users.hidden, banned: users.banned, createdAt: users.createdAt }).from(users),
      solves: await db.select().from(solves),
    };
    return file(JSON.stringify(data, null, 2), `instant-ctf-backup-${stamp}.json`, "application/json");
  }
  return new Response("Not found", { status: 404 });
}

function file(body: string, name: string, type: string) {
  return new Response(body, {
    headers: { "content-type": `${type}; charset=utf-8`, "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" },
  });
}
