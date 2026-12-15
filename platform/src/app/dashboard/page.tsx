import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { environments } from "@/db/schema";
import { LabStatus } from "@/components/lab-status";
import { DifficultyBadge, Empty, fmtDate, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { displayNameOf, requireUser } from "@/server/auth/session";
import { listChallengesForUser, sortCategories } from "@/server/challenges";
import { labViewFor } from "@/server/infra/adapter";
import { getUserStanding } from "@/server/scoring";
import { ctfPhase, freezeTime, getSettings } from "@/server/settings";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const user = await requireUser();
  const s = await getSettings();
  const db = await getDb();
  const [list, standing, envs] = await Promise.all([
    listChallengesForUser(user.id),
    getUserStanding(user.id),
    db.select().from(environments).where(eq(environments.enabled, true)).orderBy(asc(environments.id)),
  ]);
  const labs = await Promise.all(envs.map(async (e) => ({ env: e, view: await labViewFor(e, user.id) })));
  const solved = list.filter((c) => c.solvedAt);
  const total = list.reduce((a, c) => a + c.value, 0);
  const categories = sortCategories(list.map((c) => c.category));
  const next = list.filter((c) => !c.solvedAt).slice(0, 4);
  const frozen = freezeTime(s);
  const phase = ctfPhase(s);

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome, ${displayNameOf(user)}`}
        subtitle={phase === "running" ? "The CTF is live. Good hunting." : phase === "ended" ? "The CTF has ended. Submissions are closed." : `The CTF starts ${fmtDate(s.startAt)}.`}
        actions={<Link href="/challenges" className="btn">Open challenges</Link>}
      />
      {user.mustChangePassword && (
        <div className="card border-warn/50 text-sm">
          Please <Link href="/profile?changePassword=1" className="link">change your password</Link> before you start.
        </div>
      )}
      {s.announcement && <div className="card border-accent/40 whitespace-pre-wrap text-sm">{s.announcement}</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Score" value={standing.me?.score ?? 0} hint={`${total} points on offer`} />
        <Stat
          label="Rank"
          value={user.role === "admin" ? "—" : standing.me ? `#${standing.me.rank}` : "—"}
          hint={user.role === "admin" ? "Admins are not ranked" : `of ${standing.total} players`}
        />
        <Stat label="Solved" value={`${solved.length}/${list.length}`} />
        <Stat label="Last solve" value={<span className="text-base">{solved.length ? fmtDate(solved.at(-1)!.solvedAt) : "—"}</span>} />
      </div>
      {frozen && new Date() > frozen && <p className="text-xs text-muted">The public scoreboard is frozen; your own score above is live.</p>}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card space-y-4">
          <h2 className="font-semibold">Progress by category</h2>
          {categories.length === 0 && <p className="text-sm text-muted">No challenges are published yet.</p>}
          {categories.map((cat) => {
            const items = list.filter((c) => c.category === cat);
            const done = items.filter((c) => c.solvedAt).length;
            return (
              <div key={cat}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{cat}</span>
                  <span className="text-muted">{done}/{items.length}</span>
                </div>
                <ProgressBar value={done} max={items.length} />
              </div>
            );
          })}
        </section>
        <section className="space-y-3">
          <h2 className="font-semibold">Lab</h2>
          {labs.length === 0 ? <Empty>No lab is configured yet.</Empty> : labs.map((l) => <LabStatus key={l.env.id} lab={l.view} name={l.env.name} />)}
        </section>
      </div>

      <section>
        <h2 className="mb-3 font-semibold">Up next</h2>
        {next.length === 0 ? (
          <Empty>{list.length ? "You solved everything. Impressive!" : "No challenges yet."}</Empty>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {next.map((c) => (
              <Link key={c.id} href={`/challenges/${c.slug}`} className="card block transition hover:border-accent">
                <div className="text-xs text-muted">{c.category}</div>
                <div className="font-semibold">{c.name}</div>
                <div className="mt-2 flex items-center justify-between">
                  <DifficultyBadge difficulty={c.difficulty} />
                  <span className="font-mono text-sm text-accent-2">{c.value}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {solved.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">Recent solves</h2>
          <div className="card p-0">
            <table className="table">
              <tbody>
                {solved.slice(-5).reverse().map((c) => (
                  <tr key={c.id}>
                    <td><Link className="link" href={`/challenges/${c.slug}`}>{c.name}</Link></td>
                    <td className="text-muted">{c.category}</td>
                    <td className="font-mono">+{c.value}</td>
                    <td className="text-right text-muted">{fmtDate(c.solvedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
