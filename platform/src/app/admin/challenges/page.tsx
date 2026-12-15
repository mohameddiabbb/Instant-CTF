import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { challenges, environments } from "@/db/schema";
import { Badge, DifficultyBadge, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/server/auth/session";

export const metadata = { title: "Manage challenges" };

export default async function AdminChallenges() {
  await requireAdmin();
  const db = await getDb();
  const list = await db
    .select({
      id: challenges.id, slug: challenges.slug, name: challenges.name, category: challenges.category, difficulty: challenges.difficulty,
      value: challenges.value, state: challenges.state, env: environments.name,
      flags: sql<number>`(SELECT COUNT(*)::int FROM flags f WHERE f.challenge_id = "challenges"."id")`,
      solves: sql<number>`(SELECT COUNT(*)::int FROM solves s WHERE s.challenge_id = "challenges"."id")`,
    })
    .from(challenges)
    .leftJoin(environments, eq(environments.id, challenges.environmentId))
    .orderBy(asc(challenges.sortOrder), asc(challenges.id));
  const total = list.filter((c) => c.state === "visible").reduce((a, c) => a + c.value, 0);
  return (
    <div>
      <PageHeader title="Challenges" subtitle={`${list.length} challenges · ${total} points visible`} actions={<Link className="btn" href="/admin/challenges/new">New challenge</Link>} />
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>ID</th><th>Name</th><th>Category</th><th>Difficulty</th><th className="text-right">Points</th><th>Lab</th><th>Flags</th><th className="text-right">Solves</th><th>State</th></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td className="font-mono">{c.slug}</td>
                <td><Link className="link" href={`/admin/challenges/${c.id}`}>{c.name}</Link></td>
                <td className="text-muted">{c.category}</td>
                <td><DifficultyBadge difficulty={c.difficulty} /></td>
                <td className="text-right font-mono">{c.value}</td>
                <td className="text-xs text-muted">{c.env ?? "—"}</td>
                <td>{c.flags > 0 ? c.flags : <Badge tone="danger">none</Badge>}</td>
                <td className="text-right font-mono">{c.solves}</td>
                <td>{c.state === "visible" ? <Badge tone="ok">visible</Badge> : <Badge>hidden</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
