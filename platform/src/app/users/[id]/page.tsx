import { and, eq, lte } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { challenges, solves, users } from "@/db/schema";
import { Empty, fmtDate, PageHeader, Stat } from "@/components/ui";
import { getCurrentUser } from "@/server/auth/session";
import { getScoreboard } from "@/server/scoring";
import { freezeTime, getSettings } from "@/server/settings";
import { idSchema } from "@/server/validation";

export default async function PublicUserPage({ params }: { params: Promise<{ id: string }> }) {
  const [viewer, s] = await Promise.all([getCurrentUser(), getSettings()]);
  if (!s.scoreboardPublic && !viewer) notFound();
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) notFound();
  const db = await getDb();
  const [u] = await db
    .select({ id: users.id, username: users.username, displayName: users.displayName, role: users.role, hidden: users.hidden, banned: users.banned })
    .from(users)
    .where(eq(users.id, parsed.data));
  const isAdmin = viewer?.role === "admin";
  if (!u || u.role !== "student" || ((u.hidden || u.banned) && !isAdmin && viewer?.id !== u.id)) notFound();

  const until = isAdmin || viewer?.id === u.id ? null : freezeTime(s);
  const list = await db
    .select({ name: challenges.name, category: challenges.category, value: challenges.value, at: solves.createdAt })
    .from(solves)
    .innerJoin(challenges, eq(challenges.id, solves.challengeId))
    .where(and(eq(solves.userId, u.id), until ? lte(solves.createdAt, until) : undefined))
    .orderBy(solves.createdAt);
  const row = (await getScoreboard({ until, includeHidden: true })).find((r) => r.userId === u.id);

  return (
    <div className="space-y-6">
      <PageHeader title={u.displayName || u.username} subtitle={`@${u.username}`} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Points" value={row?.score ?? 0} />
        <Stat label="Rank" value={row ? `#${row.rank}` : "—"} />
        <Stat label="Solves" value={list.length} />
      </div>
      {list.length === 0 ? (
        <Empty>No solves yet.</Empty>
      ) : (
        <div className="card p-0">
          <table className="table">
            <thead><tr><th>Challenge</th><th>Category</th><th className="text-right">Points</th><th className="text-right">Solved</th></tr></thead>
            <tbody>
              {list.map((r, i) => (
                <tr key={i}><td>{r.name}</td><td className="text-muted">{r.category}</td><td className="text-right font-mono">{r.value}</td><td className="text-right text-muted">{fmtDate(r.at)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
