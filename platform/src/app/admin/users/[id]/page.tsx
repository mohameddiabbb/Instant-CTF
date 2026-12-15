import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { challenges, solves, submissions, users } from "@/db/schema";
import { awardSolveAction, clearUserSolvesAction, deleteUserAction, resetUserPasswordAction, updateUserAction } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Field, fmtDate, PageHeader, Stat } from "@/components/ui";
import { requireAdmin } from "@/server/auth/session";
import { getScoreboard } from "@/server/scoring";
import { idSchema } from "@/server/validation";

export default async function AdminUser({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin();
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) notFound();
  const id = parsed.data;
  const db = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, id));
  if (!u) notFound();
  const [solved, subs, all, board] = await Promise.all([
    db.select({ challengeId: solves.challengeId, name: challenges.name, slug: challenges.slug, value: challenges.value, at: solves.createdAt })
      .from(solves).innerJoin(challenges, eq(challenges.id, solves.challengeId)).where(eq(solves.userId, id)).orderBy(asc(solves.createdAt)),
    db.select({ id: submissions.id, correct: submissions.correct, provided: submissions.provided, ip: submissions.ip, at: submissions.createdAt, name: challenges.name })
      .from(submissions).innerJoin(challenges, eq(challenges.id, submissions.challengeId)).where(eq(submissions.userId, id)).orderBy(desc(submissions.createdAt)).limit(100),
    db.select({ id: challenges.id, slug: challenges.slug, name: challenges.name }).from(challenges).orderBy(asc(challenges.sortOrder)),
    getScoreboard({ includeHidden: true }),
  ]);
  const row = board.find((r) => r.userId === id);
  const unsolved = all.filter((c) => !solved.some((s) => s.challengeId === c.id));

  return (
    <div className="space-y-8">
      <PageHeader title={u.username} subtitle={<Link href="/admin/users" className="link">← All accounts</Link>} />
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Points" value={row?.score ?? 0} />
        <Stat label="Rank" value={row ? `#${row.rank}` : "—"} />
        <Stat label="Solves" value={solved.length} />
        <Stat label="Created" value={<span className="text-sm">{fmtDate(u.createdAt)}</span>} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 font-semibold">Account</h2>
          <ActionForm action={updateUserAction}>
            <input type="hidden" name="id" value={u.id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Username"><input name="username" className="input" defaultValue={u.username} required /></Field>
              <Field label="Display name"><input name="displayName" className="input" defaultValue={u.displayName ?? ""} /></Field>
              <Field label="Email"><input name="email" type="email" className="input" defaultValue={u.email ?? ""} /></Field>
              <Field label="Role">
                <select name="role" className="input" defaultValue={u.role}>
                  <option value="student">Student</option>
                  <option value="admin">Admin / instructor</option>
                </select>
              </Field>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" name="banned" defaultChecked={u.banned} /> Banned (cannot log in)</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="hidden" defaultChecked={u.hidden} /> Hidden from scoreboard</label>
            </div>
            <SubmitButton>Save</SubmitButton>
          </ActionForm>
        </section>
        <section className="card">
          <h2 className="mb-4 font-semibold">Reset password</h2>
          <ActionForm action={resetUserPasswordAction} resetOnSuccess>
            <input type="hidden" name="id" value={u.id} />
            <Field label="New password" hint="Leave blank to generate one. Their sessions are signed out.">
              <input name="password" className="input font-mono" autoComplete="off" minLength={8} />
            </Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="mustChange" defaultChecked /> Ask them to change it at next login</label>
            <SubmitButton>Reset password</SubmitButton>
          </ActionForm>
        </section>
      </div>

      <section className="card">
        <h2 className="mb-4 font-semibold">Solves</h2>
        <table className="table mb-4">
          <tbody>
            {solved.map((s) => (
              <tr key={s.challengeId}>
                <td>{s.slug} · {s.name}</td><td className="font-mono">{s.value}</td><td className="text-muted">{fmtDate(s.at)}</td>
                <td className="text-right">
                  <ActionForm action={clearUserSolvesAction} className="inline" confirmText="Remove this solve?">
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="challengeId" value={s.challengeId} />
                    <SubmitButton className="btn-danger py-1 text-xs">Remove</SubmitButton>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {unsolved.length > 0 && (
          <ActionForm action={awardSolveAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={u.id} />
            <Field label="Award a solve manually">
              <select name="challengeId" className="input">
                {unsolved.map((c) => <option key={c.id} value={c.id}>{c.slug} · {c.name}</option>)}
              </select>
            </Field>
            <SubmitButton className="btn-ghost">Award</SubmitButton>
          </ActionForm>
        )}
      </section>

      <section className="card overflow-x-auto p-0">
        <h2 className="px-4 pt-4 font-semibold">Submissions (latest 100)</h2>
        <table className="table">
          <thead><tr><th>Challenge</th><th>Result</th><th>Typed (wrong only)</th><th>IP</th><th>When</th></tr></thead>
          <tbody>
            {subs.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{s.correct ? <Badge tone="ok">correct</Badge> : <Badge tone="danger">wrong</Badge>}</td>
                <td className="max-w-xs truncate font-mono text-xs text-muted">{s.provided ?? ""}</td>
                <td className="font-mono text-xs text-muted">{s.ip}</td>
                <td className="text-xs text-muted">{fmtDate(s.at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {u.id !== me.id && (
        <section className="card border-danger/40">
          <h2 className="mb-2 font-semibold text-danger">Delete account</h2>
          <p className="mb-3 text-sm text-muted">Deletes the account with all of its submissions and solves. This cannot be undone. Banning is usually better.</p>
          <ActionForm action={deleteUserAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={u.id} />
            <Field label='Type "DELETE" to confirm'><input name="confirm" className="input" autoComplete="off" /></Field>
            <SubmitButton className="btn-danger">Delete permanently</SubmitButton>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
