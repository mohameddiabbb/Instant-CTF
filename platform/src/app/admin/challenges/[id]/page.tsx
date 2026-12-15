import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { challenges, environments, flags, hints } from "@/db/schema";
import { addFlagAction, addHintAction, deleteChallengeAction, deleteFlagAction, deleteHintAction, updateChallengeAction } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Field, fmtDate, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/server/auth/session";
import { idSchema } from "@/server/validation";
import { ChallengeFields } from "../fields";

export default async function EditChallenge({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) notFound();
  const db = await getDb();
  const [c] = await db.select().from(challenges).where(eq(challenges.id, parsed.data));
  if (!c) notFound();
  const [envs, flagList, hintList] = await Promise.all([
    db.select({ id: environments.id, name: environments.name }).from(environments),
    db.select({ id: flags.id, preview: flags.preview, caseSensitive: flags.caseSensitive, createdAt: flags.createdAt }).from(flags).where(eq(flags.challengeId, c.id)),
    db.select().from(hints).where(eq(hints.challengeId, c.id)).orderBy(asc(hints.sortOrder), asc(hints.id)),
  ]);
  return (
    <div className="space-y-8">
      <PageHeader
        title={`${c.slug} · ${c.name}`}
        subtitle={<Link className="link" href="/admin/challenges">← All challenges</Link>}
        actions={c.state === "visible" ? <Link className="btn-ghost" href={`/challenges/${c.slug}`}>View as student</Link> : undefined}
      />
      <section className="card">
        <ActionForm action={updateChallengeAction}>
          <input type="hidden" name="id" value={c.id} />
          <ChallengeFields c={c} envs={envs} />
          <SubmitButton>Save challenge</SubmitButton>
        </ActionForm>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card space-y-4">
          <h2 className="font-semibold">Accepted flags</h2>
          <p className="text-xs text-muted">Only fingerprints are stored, so flags cannot be read back here. To change a flag, add the new one and remove the old one.</p>
          {flagList.length === 0 && <p className="text-sm text-danger">No flag set: nobody can solve this challenge.</p>}
          <ul className="space-y-2">
            {flagList.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2">
                <span className="font-mono text-sm">{f.preview} {!f.caseSensitive && <Badge>case-insensitive</Badge>}</span>
                <span className="flex items-center gap-2 text-xs text-muted">
                  {fmtDate(f.createdAt)}
                  <ActionForm action={deleteFlagAction} className="inline" confirmText="Remove this flag?">
                    <input type="hidden" name="id" value={f.id} />
                    <SubmitButton className="btn-danger py-1 text-xs">Remove</SubmitButton>
                  </ActionForm>
                </span>
              </li>
            ))}
          </ul>
          <ActionForm action={addFlagAction} resetOnSuccess>
            <input type="hidden" name="challengeId" value={c.id} />
            <Field label="Add flag"><input name="flag" className="input font-mono" autoComplete="off" placeholder="INSTANT{...}" required /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="caseInsensitive" /> Case-insensitive</label>
            <SubmitButton className="btn-ghost">Add flag</SubmitButton>
          </ActionForm>
        </section>

        <section className="card space-y-4">
          <h2 className="font-semibold">Hints</h2>
          <p className="text-xs text-muted">The original event ran with no hints. Add them here if you change your mind; a cost is subtracted from the student&apos;s score when they unlock it.</p>
          {hintList.map((h) => (
            <div key={h.id} className="rounded-lg border border-line p-3 text-sm">
              <div className="mb-1 flex items-center justify-between">
                <strong>{h.title}</strong>
                <span className="flex items-center gap-2">
                  <Badge tone={h.cost ? "warn" : "muted"}>{h.cost} pts</Badge>
                  <ActionForm action={deleteHintAction} className="inline" confirmText="Delete this hint?">
                    <input type="hidden" name="id" value={h.id} />
                    <SubmitButton className="btn-danger py-1 text-xs">Delete</SubmitButton>
                  </ActionForm>
                </span>
              </div>
              <p className="whitespace-pre-wrap text-muted">{h.content}</p>
            </div>
          ))}
          <ActionForm action={addHintAction} resetOnSuccess>
            <input type="hidden" name="challengeId" value={c.id} />
            <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
              <Field label="Title"><input name="title" className="input" defaultValue="Hint" /></Field>
              <Field label="Cost"><input name="cost" type="number" min={0} className="input" defaultValue={0} /></Field>
            </div>
            <Field label="Text"><textarea name="content" rows={3} className="input" required /></Field>
            <SubmitButton className="btn-ghost">Add hint</SubmitButton>
          </ActionForm>
        </section>
      </div>

      <section className="card border-danger/40">
        <h2 className="mb-2 font-semibold text-danger">Delete challenge</h2>
        <p className="mb-3 text-sm text-muted">Removes the challenge with its flags, hints, submissions and solves. Hiding it is usually better.</p>
        <ActionForm action={deleteChallengeAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={c.id} />
          <Field label='Type "DELETE" to confirm'><input name="confirm" className="input" autoComplete="off" /></Field>
          <SubmitButton className="btn-danger">Delete permanently</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
