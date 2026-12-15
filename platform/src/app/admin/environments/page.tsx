import { asc } from "drizzle-orm";
import { getDb } from "@/db/client";
import { environments, type Environment } from "@/db/schema";
import { deleteEnvironmentAction, saveEnvironmentAction } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Field, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/server/auth/session";
import { orchestratorConfigured, probe } from "@/server/infra/adapter";

export const metadata = { title: "Labs" };

function EnvForm({ e }: { e?: Environment }) {
  return (
    <ActionForm action={saveEnvironmentAction} resetOnSuccess={!e}>
      {e && <input type="hidden" name="id" value={e.id} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Identifier"><input name="slug" className="input font-mono" defaultValue={e?.slug ?? ""} required /></Field>
        <Field label="Name"><input name="name" className="input" defaultValue={e?.name ?? ""} required /></Field>
        <Field label="Kind">
          <select name="kind" className="input" defaultValue={e?.kind ?? "static"}>
            <option value="static">Shared lab at a fixed URL</option>
            <option value="orchestrated">One lab per student (orchestrator)</option>
            <option value="none">No lab</option>
          </select>
        </Field>
        <Field label="Public URL (shared lab)" hint="What students attack, e.g. http://10.0.0.5:8080">
          <input name="baseUrl" className="input font-mono" defaultValue={e?.baseUrl ?? ""} placeholder="http://lab-host:8080" />
        </Field>
        <Field label="Health check path" hint="Empty = do not check (lab on a private network Vercel cannot reach)">
          <input name="healthPath" className="input font-mono" defaultValue={e?.healthPath ?? "/"} />
        </Field>
        <Field label="Orchestrator template" hint="e.g. ctf-box (per-student labs only)">
          <input name="template" className="input font-mono" defaultValue={e?.template ?? ""} />
        </Field>
      </div>
      <Field label="Notes"><textarea name="description" rows={2} className="input" defaultValue={e?.description ?? ""} /></Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={e?.enabled ?? true} /> Enabled</label>
      <SubmitButton>{e ? "Save lab" : "Add lab"}</SubmitButton>
    </ActionForm>
  );
}

export default async function AdminEnvironments() {
  await requireAdmin();
  const db = await getDb();
  const list = await db.select().from(environments).orderBy(asc(environments.id));
  const statuses = await Promise.all(list.map((e) => (e.kind === "static" && e.baseUrl && e.healthPath ? probe(e.baseUrl, e.healthPath) : Promise.resolve(null))));
  return (
    <div className="space-y-6">
      <PageHeader
        title="Labs (challenge infrastructure)"
        subtitle="The Docker labs run outside Vercel. Point each lab at where it runs; the platform keeps working if a lab is down."
      />
      <div className="card text-sm">
        Per-student orchestrator:{" "}
        {orchestratorConfigured() ? <Badge tone="ok">configured</Badge> : <Badge>not configured</Badge>}
        <span className="ml-2 text-muted">Set ORCHESTRATOR_URL and ORCHESTRATOR_TOKEN in Vercel to enable it. See DEPLOYMENT.md.</span>
      </div>
      {list.map((e, i) => (
        <section key={e.id} className="card space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">{e.name}</h2>
            {statuses[i] && <Badge tone={statuses[i]!.status === "online" ? "ok" : "danger"}>{statuses[i]!.status}{statuses[i]!.detail ? ` (${statuses[i]!.detail})` : ""}</Badge>}
            {!e.enabled && <Badge>disabled</Badge>}
          </div>
          <EnvForm e={e} />
          <ActionForm action={deleteEnvironmentAction} confirmText="Remove this lab? Challenges keep working without it.">
            <input type="hidden" name="id" value={e.id} />
            <SubmitButton className="btn-danger py-1 text-xs">Remove lab</SubmitButton>
          </ActionForm>
        </section>
      ))}
      <section className="card">
        <h2 className="mb-4 font-semibold">Add a lab</h2>
        <EnvForm />
      </section>
    </div>
  );
}
