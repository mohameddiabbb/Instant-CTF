import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { challenges, submissions, users } from "@/db/schema";
import { Badge, fmtDate, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/server/auth/session";

export const metadata = { title: "Submissions" };
const PAGE = 100;

export default async function AdminSubmissions({ searchParams }: { searchParams: Promise<{ result?: string; challenge?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Math.min(10_000, Number(sp.page) || 1));
  const db = await getDb();
  const allChallenges = await db.select({ id: challenges.id, slug: challenges.slug, name: challenges.name }).from(challenges).orderBy(challenges.sortOrder);
  const challengeId = Number(sp.challenge) || 0;
  const where = and(
    sp.result === "correct" ? eq(submissions.correct, true) : sp.result === "wrong" ? eq(submissions.correct, false) : undefined,
    challengeId ? eq(submissions.challengeId, challengeId) : undefined,
  );
  const rows = await db
    .select({ id: submissions.id, correct: submissions.correct, provided: submissions.provided, ip: submissions.ip, at: submissions.createdAt, userId: users.id, user: users.username, challenge: challenges.slug })
    .from(submissions)
    .innerJoin(users, eq(users.id, submissions.userId))
    .innerJoin(challenges, eq(challenges.id, submissions.challengeId))
    .where(where)
    .orderBy(desc(submissions.createdAt))
    .limit(PAGE + 1)
    .offset((page - 1) * PAGE);
  const more = rows.length > PAGE;
  const qs = (p: number) => `?${new URLSearchParams({ ...(sp.result ? { result: sp.result } : {}), ...(challengeId ? { challenge: String(challengeId) } : {}), page: String(p) })}`;

  return (
    <div className="space-y-4">
      <PageHeader title="Submissions" subtitle="Every right and wrong flag. Correct flags are never stored, only that they were correct." actions={<a className="btn-ghost" href="/admin/export/submissions" download>Export CSV</a>} />
      <form className="flex flex-wrap gap-2">
        <select name="result" defaultValue={sp.result ?? ""} className="input w-auto">
          <option value="">All results</option><option value="correct">Correct</option><option value="wrong">Wrong</option>
        </select>
        <select name="challenge" defaultValue={challengeId ? String(challengeId) : ""} className="input w-auto">
          <option value="">All challenges</option>
          {allChallenges.map((c) => <option key={c.id} value={c.id}>{c.slug} · {c.name}</option>)}
        </select>
        <button className="btn-ghost" type="submit">Filter</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>When</th><th>Student</th><th>Challenge</th><th>Result</th><th>Typed (wrong only)</th><th>IP</th></tr></thead>
          <tbody>
            {rows.slice(0, PAGE).map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap text-xs text-muted">{fmtDate(r.at)}</td>
                <td><Link className="link" href={`/admin/users/${r.userId}`}>{r.user}</Link></td>
                <td className="font-mono">{r.challenge}</td>
                <td>{r.correct ? <Badge tone="ok">correct</Badge> : <Badge tone="danger">wrong</Badge>}</td>
                <td className="max-w-xs truncate font-mono text-xs text-muted">{r.provided ?? ""}</td>
                <td className="font-mono text-xs text-muted">{r.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        {page > 1 && <Link className="btn-ghost" href={qs(page - 1)}>← Newer</Link>}
        {more && <Link className="btn-ghost" href={qs(page + 1)}>Older →</Link>}
      </div>
    </div>
  );
}
