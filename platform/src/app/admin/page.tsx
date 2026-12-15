import Link from "next/link";
import { count, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { challenges, solves, submissions, users } from "@/db/schema";
import { Badge, fmtDate, PageHeader, Stat } from "@/components/ui";
import { requireAdmin } from "@/server/auth/session";
import { getScoreboard } from "@/server/scoring";
import { ctfPhase, getSettings } from "@/server/settings";

export const metadata = { title: "Admin" };

export default async function AdminHome() {
  await requireAdmin();
  const db = await getDb();
  const s = await getSettings();
  const [[students], [chal], [subs], [right], recent, perChallenge, board] = await Promise.all([
    db.select({ n: count() }).from(users).where(eq(users.role, "student")),
    db.select({ n: count(), hidden: sql<number>`COUNT(*) FILTER (WHERE ${challenges.state} = 'hidden')::int` }).from(challenges),
    db.select({ n: count() }).from(submissions),
    db.select({ n: count() }).from(solves),
    db
      .select({ id: submissions.id, correct: submissions.correct, at: submissions.createdAt, user: users.username, challenge: challenges.name })
      .from(submissions)
      .innerJoin(users, eq(users.id, submissions.userId))
      .innerJoin(challenges, eq(challenges.id, submissions.challengeId))
      .orderBy(desc(submissions.createdAt))
      .limit(10),
    db
      .select({
        id: challenges.id,
        slug: challenges.slug,
        name: challenges.name,
        solves: sql<number>`(SELECT COUNT(*)::int FROM solves s WHERE s.challenge_id = "challenges"."id")`,
        wrong: sql<number>`(SELECT COUNT(*)::int FROM submissions sb WHERE sb.challenge_id = "challenges"."id" AND sb.correct = false)`,
      })
      .from(challenges)
      .orderBy(challenges.sortOrder, challenges.id),
    getScoreboard({ includeHidden: true }),
  ]);
  const phase = ctfPhase(s);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Admin overview"
        subtitle={<>Event is <Badge tone={phase === "running" ? "ok" : "warn"}>{phase}</Badge></>}
        actions={
          <>
            <a className="btn-ghost" href="/admin/export/scoreboard" download>Export scoreboard CSV</a>
            <a className="btn-ghost" href="/admin/export/submissions" download>Export submissions CSV</a>
            <a className="btn-ghost" href="/admin/export/backup" download>Backup JSON</a>
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Students" value={students.n} />
        <Stat label="Challenges" value={chal.n} hint={`${chal.hidden} hidden`} />
        <Stat label="Submissions" value={subs.n} />
        <Stat label="Solves" value={right.n} />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card p-0">
          <h2 className="px-4 pt-4 font-semibold">Solves per challenge</h2>
          <table className="table">
            <thead><tr><th>Challenge</th><th className="text-right">Solves</th><th className="text-right">Wrong tries</th></tr></thead>
            <tbody>
              {perChallenge.map((c) => (
                <tr key={c.id}>
                  <td><Link className="link" href={`/admin/challenges/${c.id}`}>{c.slug} · {c.name}</Link></td>
                  <td className="text-right font-mono">{c.solves}</td>
                  <td className="text-right font-mono text-muted">{c.wrong}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <div className="space-y-6">
          <section className="card p-0">
            <h2 className="px-4 pt-4 font-semibold">Live scoreboard (top 10)</h2>
            <table className="table">
              <tbody>
                {board.slice(0, 10).map((r) => (
                  <tr key={r.userId}><td className="font-mono text-muted">#{r.rank}</td><td><Link className="link" href={`/admin/users/${r.userId}`}>{r.username}</Link></td><td className="text-right font-mono">{r.score}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="card p-0">
            <div className="flex items-center justify-between px-4 pt-4">
              <h2 className="font-semibold">Latest submissions</h2>
              <Link href="/admin/submissions" className="link text-sm">All</Link>
            </div>
            <table className="table">
              <tbody>
                {recent.map((r) => (
                  <tr key={r.id}>
                    <td>{r.user}</td><td>{r.challenge}</td>
                    <td>{r.correct ? <Badge tone="ok">correct</Badge> : <Badge tone="danger">wrong</Badge>}</td>
                    <td className="text-right text-xs text-muted">{fmtDate(r.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </div>
  );
}
