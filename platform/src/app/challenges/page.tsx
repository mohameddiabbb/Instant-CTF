import Link from "next/link";
import { listChallengesForUser, sortCategories } from "@/server/challenges";
import { requireUser } from "@/server/auth/session";
import { DifficultyBadge, Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Challenges" };

export default async function ChallengesPage() {
  const user = await requireUser();
  const list = await listChallengesForUser(user.id);
  const cats = sortCategories(list.map((c) => c.category));
  const solved = list.filter((c) => c.solvedAt).length;
  return (
    <div>
      <PageHeader
        title="Challenges"
        subtitle={`${solved} of ${list.length} solved · Flags look like INSTANT{...} and are case sensitive.`}
      />
      {list.length === 0 && <Empty>No challenges are published yet. Check back when the CTF starts.</Empty>}
      <div className="space-y-10">
        {cats.map((cat) => (
          <section key={cat}>
            <h2 className="mb-3 text-lg font-semibold">{cat}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list
                .filter((c) => c.category === cat)
                .map((c) => (
                  <Link
                    key={c.id}
                    href={`/challenges/${c.slug}`}
                    className={`card group block transition hover:-translate-y-0.5 hover:border-accent ${c.solvedAt ? "border-ok/50 bg-ok/5" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-xs text-muted">{c.slug}</div>
                        <div className="font-semibold group-hover:text-accent-2">{c.name}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-lg font-bold text-accent-2">{c.value}</div>
                        {c.solvedAt && <div className="text-xs text-ok">✓ solved</div>}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-muted">
                      <DifficultyBadge difficulty={c.difficulty} />
                      <span>{c.solveCount} {c.solveCount === 1 ? "solve" : "solves"}</span>
                    </div>
                  </Link>
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
