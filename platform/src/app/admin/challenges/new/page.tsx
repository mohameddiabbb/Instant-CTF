import { getDb } from "@/db/client";
import { environments } from "@/db/schema";
import { createChallengeAction } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/server/auth/session";
import { ChallengeFields } from "../fields";

export const metadata = { title: "New challenge" };

export default async function NewChallenge() {
  await requireAdmin();
  const db = await getDb();
  const envs = await db.select({ id: environments.id, name: environments.name }).from(environments);
  return (
    <div>
      <PageHeader title="New challenge" />
      <div className="card">
        <ActionForm action={createChallengeAction}>
          <ChallengeFields envs={envs} />
          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <Field label="Flag" hint="Stored only as a SHA-256 fingerprint. Keep the plaintext in your instructor answer key.">
              <input name="flag" className="input font-mono" autoComplete="off" placeholder="INSTANT{...}" />
            </Field>
            <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" name="caseInsensitive" /> Case-insensitive</label>
          </div>
          <SubmitButton>Create challenge</SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}
