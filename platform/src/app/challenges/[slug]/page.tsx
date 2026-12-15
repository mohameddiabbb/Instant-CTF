import Link from "next/link";
import { notFound } from "next/navigation";
import { FlagForm, HintUnlock } from "@/components/challenge-client";
import { LabStatus } from "@/components/lab-status";
import { Badge, DifficultyBadge, RichText } from "@/components/ui";
import { requireUser } from "@/server/auth/session";
import { getChallengeForUser } from "@/server/challenges";
import { labViewFor, renderDescription } from "@/server/infra/adapter";
import { slugSchema } from "@/server/validation";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  return { title: /^[A-Za-z0-9_-]{1,32}$/.test(slug) ? slug : "Challenge" };
}

export default async function ChallengePage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser();
  const parsed = slugSchema.safeParse((await params).slug);
  if (!parsed.success) notFound();
  const data = await getChallengeForUser(parsed.data, user.id);
  if (!data) notFound();
  const { challenge: c, hints, environment, attempts, solveCount } = data;
  const lab = await labViewFor(environment, user.id);

  return (
    <div className="space-y-6">
      <Link href="/challenges" className="text-sm text-muted hover:text-ink">← All challenges</Link>
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <article className="card space-y-5">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="font-mono text-xs text-muted">{c.slug} · {c.category}</div>
              <h1 className="text-2xl font-bold">{c.name}</h1>
            </div>
            <div className="text-right">
              <div className="font-mono text-2xl font-bold text-accent-2">{c.value}</div>
              <div className="text-xs text-muted">points</div>
            </div>
          </header>
          <div className="flex flex-wrap gap-2">
            <DifficultyBadge difficulty={c.difficulty} />
            <Badge>{solveCount} {solveCount === 1 ? "solve" : "solves"}</Badge>
            <Badge>{attempts} {attempts === 1 ? "attempt" : "attempts"} by you</Badge>
            {c.solvedAt && <Badge tone="ok">Solved</Badge>}
          </div>
          <RichText text={renderDescription(c.description, lab.url)} />
          <div className="border-t border-line pt-5">
            <FlagForm slug={c.slug} solved={!!c.solvedAt} />
          </div>
        </article>
        <aside className="space-y-4">
          <LabStatus lab={lab} slug={c.slug} name={environment?.name} />
          {hints.length > 0 && (
            <div className="card space-y-3">
              <h2 className="font-semibold">Hints</h2>
              {hints.map((h) => (
                <div key={h.id} className="rounded-lg border border-line p-3">
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium">{h.title}</span>
                    {h.cost > 0 && <span className="text-xs text-warn">{h.cost} pts</span>}
                  </div>
                  {h.unlocked ? <p className="whitespace-pre-wrap text-sm text-muted">{h.content}</p> : <HintUnlock hintId={h.id} cost={h.cost} />}
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
