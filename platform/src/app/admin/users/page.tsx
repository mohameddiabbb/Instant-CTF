import Link from "next/link";
import { asc, ilike, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { bulkCreateUsersAction, createUserAction } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Field, fmtDate, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/server/auth/session";
import { getScoreboard } from "@/server/scoring";

export const metadata = { title: "Students" };

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = ((await searchParams).q ?? "").slice(0, 64).replace(/[%_\\]/g, "");
  const db = await getDb();
  const list = await db
    .select({ id: users.id, username: users.username, email: users.email, displayName: users.displayName, role: users.role, hidden: users.hidden, banned: users.banned, lastLoginAt: users.lastLoginAt })
    .from(users)
    .where(q ? or(ilike(users.username, `%${q}%`), ilike(users.email, `%${q}%`), ilike(users.displayName, `%${q}%`)) : undefined)
    .orderBy(asc(users.role), asc(users.username));
  const scores = new Map((await getScoreboard({ includeHidden: true })).map((r) => [r.userId, r]));

  return (
    <div className="space-y-8">
      <PageHeader title="Students and staff" subtitle={`${list.length} accounts`} />
      <form className="flex gap-2" role="search">
        <input name="q" defaultValue={q} className="input max-w-xs" placeholder="Search name or email" />
        <button className="btn-ghost" type="submit">Search</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>User</th><th>Email</th><th>Role</th><th className="text-right">Points</th><th>Last login</th></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td>
                  <Link href={`/admin/users/${u.id}`} className="link">{u.username}</Link>
                  {u.displayName && <span className="ml-1 text-xs text-muted">({u.displayName})</span>}
                  <span className="ml-2 space-x-1">
                    {u.banned && <Badge tone="danger">banned</Badge>}
                    {u.hidden && <Badge tone="warn">hidden</Badge>}
                  </span>
                </td>
                <td className="text-muted">{u.email ?? "—"}</td>
                <td>{u.role === "admin" ? <Badge tone="warn">admin</Badge> : "student"}</td>
                <td className="text-right font-mono">{scores.get(u.id)?.score ?? "—"}</td>
                <td className="text-xs text-muted">{fmtDate(u.lastLoginAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 font-semibold">Add one account</h2>
          <ActionForm action={createUserAction} resetOnSuccess>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Username"><input name="username" className="input" required maxLength={32} /></Field>
              <Field label="Display name"><input name="displayName" className="input" maxLength={48} /></Field>
              <Field label="Email (optional)"><input name="email" type="email" className="input" /></Field>
              <Field label="Role">
                <select name="role" className="input" defaultValue="student">
                  <option value="student">Student</option>
                  <option value="admin">Admin / instructor</option>
                </select>
              </Field>
            </div>
            <Field label="Password" hint="Leave blank to generate one.">
              <input name="password" type="text" className="input font-mono" autoComplete="off" minLength={8} />
            </Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="mustChange" /> Ask them to change it at first login</label>
            <SubmitButton>Create account</SubmitButton>
          </ActionForm>
        </section>
        <section className="card">
          <h2 className="mb-1 font-semibold">Bulk import students</h2>
          <p className="mb-4 text-sm text-muted">
            One student per line: <code className="font-mono">name,email,password</code>. Email and password may be blank; blank
            passwords are generated. Existing names are skipped. This replaces <code>create_students.py</code>.
          </p>
          <ActionForm action={bulkCreateUsersAction} resetOnSuccess>
            <textarea name="csv" rows={8} className="input font-mono" placeholder={"name,email,password\nstudent01,,\nstudent02,,"} required />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="mustChange" /> Ask them to change it at first login</label>
            <SubmitButton pendingText="Creating accounts…">Import</SubmitButton>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
