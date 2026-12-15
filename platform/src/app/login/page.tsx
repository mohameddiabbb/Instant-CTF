import { redirect } from "next/navigation";
import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field } from "@/components/ui";
import { getCurrentUser } from "@/server/auth/session";
import { getSettings } from "@/server/settings";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getCurrentUser()) redirect("/dashboard");
  const { next } = await searchParams;
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-sm pt-8">
      <h1 className="mb-1 text-2xl font-bold">Log in</h1>
      <p className="mb-6 text-sm text-muted">Use the account your instructor gave you.</p>
      <div className="card">
        <ActionForm action={loginAction}>
          <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />
          <Field label="Username">
            <input name="username" className="input" autoComplete="username" required maxLength={64} autoFocus />
          </Field>
          <Field label="Password">
            <input name="password" type="password" className="input" autoComplete="current-password" required maxLength={256} />
          </Field>
          <SubmitButton className="btn w-full" pendingText="Signing in…">Log in</SubmitButton>
        </ActionForm>
      </div>
      {s.registrationOpen && (
        <p className="mt-4 text-center text-sm text-muted">
          No account? <Link href="/register" className="link">Register</Link>
        </p>
      )}
    </div>
  );
}
