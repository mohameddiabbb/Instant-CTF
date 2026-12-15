import { notFound, redirect } from "next/navigation";
import { registerAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field } from "@/components/ui";
import { getCurrentUser } from "@/server/auth/session";
import { getSettings } from "@/server/settings";

export const metadata = { title: "Register" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  if (!(await getSettings()).registrationOpen) notFound();
  return (
    <div className="mx-auto max-w-sm pt-8">
      <h1 className="mb-6 text-2xl font-bold">Create an account</h1>
      <div className="card">
        <ActionForm action={registerAction}>
          <Field label="Username" hint="Letters, numbers, dot, dash or underscore.">
            <input name="username" className="input" autoComplete="username" required minLength={2} maxLength={32} />
          </Field>
          <Field label="Display name (optional)">
            <input name="displayName" className="input" maxLength={48} />
          </Field>
          <Field label="Email (optional)">
            <input name="email" type="email" className="input" autoComplete="email" maxLength={254} />
          </Field>
          <Field label="Password" hint="At least 8 characters.">
            <input name="password" type="password" className="input" autoComplete="new-password" required minLength={8} />
          </Field>
          <Field label="Confirm password">
            <input name="confirm" type="password" className="input" autoComplete="new-password" required minLength={8} />
          </Field>
          <SubmitButton className="btn w-full">Create account</SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}
