import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { auditLog, users } from "@/db/schema";
import { fmtDate, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/server/auth/session";

export const metadata = { title: "Audit log" };

export default async function AdminAudit() {
  await requireAdmin();
  const db = await getDb();
  const rows = await db
    .select({ id: auditLog.id, action: auditLog.action, detail: auditLog.detail, at: auditLog.createdAt, actor: users.username })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.actorId))
    .orderBy(desc(auditLog.createdAt))
    .limit(300);
  return (
    <div>
      <PageHeader title="Audit log" subtitle="Admin actions, sign-ups and failed logins (latest 300)." />
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Detail</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap text-xs text-muted">{fmtDate(r.at)}</td>
                <td>{r.actor ?? "—"}</td>
                <td className="font-mono text-xs">{r.action}</td>
                <td className="max-w-md truncate font-mono text-xs text-muted">{JSON.stringify(r.detail)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
