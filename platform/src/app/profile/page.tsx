import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { challenges, submissions } from "@/db/schema";
import { changePasswordAction, updateProfileAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Empty, Field, fmtDate, PageHeader, Stat } from "@/components/ui";
import { requireUser } from "@/server/auth/session";
import { userSolves } from "@/server/challenges";
import { getUserStanding } from "@/server/scoring";

export const metadata = { title: "Profile" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ changePassword?: string }> }) {
  const user = await requireUser();
  const { changePassword } = await searchParams;
  const db = await getDb();
  const [solved, standing, history] = await Promise.all([
    userSolves(user.id),
    getUserStanding(user.id),
    db
      .select({ id: submissions.id, correct: submissions.correct, at: submissions.createdAt, name: challenges.name, slug: challenges.slug })
      .from(submissions)
      .innerJoin(challenges, eq(challenges.id, submissions.challengeId))
      .where(eq(submissions.userId, user.id))
      .orderBy(desc(submissions.createdAt))
      .limit(50),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader title="Profile" subtitle={`Signed in as @${user.username}${user.email ? ` · ${user.email}` : ""}`} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Points" value={standing.me?.score ?? 0} />
        <Stat label="Rank" value={standing.me ? `#${standing.me.rank}` : "—"} />
        <Stat label="Solves" value={solved.length} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 font-semibold">Display name</h2>
          <ActionForm action={updateProfileAction}>
            <Field label="Shown on the scoreboard">
              <input name="displayName" className="input" defaultValue={user.displayName ?? ""} maxLength={48} placeholder={user.username} />
            </Field>
            <SubmitButton>Save</SubmitButton>
          </ActionForm>
        </section>
        <section id="password" className={`card ${changePassword || user.mustChangePassword ? "border-warn/60" : ""}`}>
          <h2 className="mb-4 font-semibold">Change password</h2>
          <ActionForm action={changePasswordAction} resetOnSuccess>
            <Field label="Current password">
              <input name="current" type="password" className="input" autoComplete="current-password" required />
            </Field>
            <Field label="New password" hint="At least 8 characters.">
              <input name="password" type="password" className="input" autoComplete="new-password" required minLength={8} />
            </Field>
            <Field label="Confirm new password">
              <input name="confirm" type="password" className="input" autoComplete="new-password" required minLength={8} />
            </Field>
            <SubmitButton>Change password</SubmitButton>
          </ActionForm>
        </section>
      </div>

      <section>
        <h2 className="mb-3 font-semibold">Solved challenges</h2>
        {solved.length === 0 ? (
          <Empty>Nothing solved yet.</Empty>
        ) : (
          <div className="card p-0">
            <table className="table">
              <tbody>
                {solved.map((s) => (
                  <tr key={s.slug}><td>{s.name}</td><td className="text-muted">{s.category}</td><td className="font-mono">+{s.value}</td><td className="text-right text-muted">{fmtDate(s.solvedAt)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 font-semibold">Submission history</h2>
        {history.length === 0 ? (
          <Empty>No submissions yet.</Empty>
        ) : (
          <div className="card p-0">
            <table className="table">
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td>{h.name}</td>
                    <td>{h.correct ? <Badge tone="ok">correct</Badge> : <Badge tone="danger">incorrect</Badge>}</td>
                    <td className="text-right text-muted">{fmtDate(h.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
