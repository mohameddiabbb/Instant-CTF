import Link from "next/link";
import { count, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { challenges } from "@/db/schema";
import { getCurrentUser } from "@/server/auth/session";
import { getScoreboard } from "@/server/scoring";
import { ctfPhase, freezeTime, getSettings } from "@/server/settings";
import { Badge, fmtDate } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [user, s] = await Promise.all([getCurrentUser(), getSettings()]);
  const db = await getDb();
  const [stats] = await db
    .select({ n: count(), points: sql<number>`COALESCE(SUM(${challenges.value}),0)::int` })
    .from(challenges)
    .where(eq(challenges.state, "visible"));
  const phase = ctfPhase(s);
  const top = s.scoreboardPublic ? (await getScoreboard({ until: freezeTime(s) })).slice(0, 5) : [];

  return (
    <div className="space-y-12">
      <section className="grid items-center gap-10 pt-6 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <div className="mb-4 flex flex-wrap gap-2">
            <Badge tone={phase === "running" ? "ok" : phase === "ended" ? "danger" : "warn"}>
              {phase === "running" ? "Live" : phase === "ended" ? "Finished" : "Starting soon"}
            </Badge>
            <Badge tone="accent">Flags: INSTANT{"{...}"}</Badge>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            {s.ctfName}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">{s.tagline}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {user ? (
              <>
                <Link href="/challenges" className="btn">Go to challenges</Link>
                <Link href="/dashboard" className="btn-ghost">My dashboard</Link>
              </>
            ) : (
              <>
                <Link href="/login" className="btn">Log in to play</Link>
                {s.scoreboardPublic && <Link href="/scoreboard" className="btn-ghost">View scoreboard</Link>}
              </>
            )}
          </div>
          {(s.startAt || s.endAt) && (
            <p className="mt-6 text-sm text-muted">
              {s.startAt && <>Starts {fmtDate(s.startAt)}. </>}
              {s.endAt && <>Ends {fmtDate(s.endAt)}.</>}
            </p>
          )}
        </div>
        <div className="card relative overflow-hidden font-mono text-sm">
          <div className="mb-3 flex gap-1.5">
            <span className="h-3 w-3 rounded-full bg-danger/70" />
            <span className="h-3 w-3 rounded-full bg-warn/70" />
            <span className="h-3 w-3 rounded-full bg-ok/70" />
          </div>
          <p><span className="text-ok">student@kali</span>:<span className="text-accent">~</span>$ ./mission --brief</p>
          <p className="mt-2 text-muted">[1] Recon the Instant Portal</p>
          <p className="text-muted">[2] Find a way in</p>
          <p className="text-muted">[3] Get a shell on the server</p>
          <p className="text-muted">[4] Become root</p>
          <p className="mt-2">
            <span className="text-accent-2">{stats.n}</span> challenges · <span className="text-accent-2">{stats.points}</span> points on offer
          </p>
          <p className="mt-2 animate-pulse">▍</p>
        </div>
      </section>

      {s.announcement && (
        <section className="card border-accent/40">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-accent-2">Announcement</h2>
          <p className="whitespace-pre-wrap text-sm">{s.announcement}</p>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Web", "Explore a realistic company portal and find what its developers missed."],
          ["Network", "Discover the services a server exposes, including ones not meant for you."],
          ["Server", "Turn web access into a shell, then escalate to root on a Linux box."],
        ].map(([t, d]) => (
          <div key={t} className="card">
            <h3 className="font-semibold">{t}</h3>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>

      {top.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Top players</h2>
            <Link href="/scoreboard" className="link text-sm">Full scoreboard</Link>
          </div>
          <div className="card p-0">
            <table className="table">
              <tbody>
                {top.map((r) => (
                  <tr key={r.userId}>
                    <td className="w-12 font-mono text-muted">#{r.rank}</td>
                    <td>{r.displayName || r.username}</td>
                    <td className="text-right font-mono">{r.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="card text-sm text-muted">
        <strong className="text-ink">Rules.</strong> Attack only the lab address your instructor gives you. Do not attack this
        platform, other students, or anything outside the lab. Do not share flags. Flags are case sensitive.
      </section>
    </div>
  );
}
