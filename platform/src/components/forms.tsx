"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export type ActionResult = { ok: boolean; message?: string; data?: Record<string, unknown> };
type Action = (prev: ActionResult, form: FormData) => Promise<ActionResult>;

export function SubmitButton({ children, className = "btn", pendingText }: { children: ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending ? (pendingText ?? "Working…") : children}
    </button>
  );
}

/**
 * A form bound to a Server Action with an inline result message.
 * Generated logins returned by admin actions are shown once, with a CSV download.
 */
export function ActionForm({
  action,
  children,
  className = "space-y-4",
  resetOnSuccess = false,
  confirmText,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirmText?: string;
}) {
  const [state, formAction] = useActionState(action, { ok: false });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  const logins = (state.data?.logins as { username: string; email: string; password: string }[] | undefined) ?? [];
  const skipped = (state.data?.skipped as string[] | undefined) ?? [];
  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
    >
      {children}
      {state.message && (
        <p role="status" className={`rounded-lg border px-3 py-2 text-sm ${state.ok ? "border-ok/40 bg-ok/10 text-ok" : "border-danger/40 bg-danger/10 text-danger"}`}>
          {state.message}
        </p>
      )}
      {logins.length > 0 && <LoginsTable logins={logins} />}
      {skipped.length > 0 && (
        <details className="text-xs text-muted">
          <summary>Skipped lines ({skipped.length})</summary>
          <ul className="mt-1 list-disc pl-5">{skipped.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </details>
      )}
    </form>
  );
}

function LoginsTable({ logins }: { logins: { username: string; email: string; password: string }[] }) {
  const download = () => {
    const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const csv = "name,email,password\n" + logins.map((l) => [l.username, l.email, l.password].map(esc).join(",")).join("\n") + "\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "student_logins.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="rounded-lg border border-warn/40 bg-warn/5 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm text-warn">Shown once. Download or copy these logins now; passwords are stored only as hashes.</p>
        <button type="button" className="btn-ghost" onClick={download}>Download CSV</button>
      </div>
      <div className="max-h-72 overflow-auto">
        <table className="table font-mono text-xs">
          <thead><tr><th>User</th><th>Email</th><th>Password</th></tr></thead>
          <tbody>
            {logins.map((l) => (
              <tr key={l.username}><td>{l.username}</td><td>{l.email}</td><td>{l.password}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** datetime-local input that submits an ISO timestamp in the admin's own time zone. */
export function DateTimeInput({ name, defaultValue }: { name: string; defaultValue: string | null }) {
  const toLocal = (iso: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    const off = d.getTimezoneOffset() * 60_000;
    return new Date(d.getTime() - off).toISOString().slice(0, 16);
  };
  // Filled in after mount: the server does not know the admin's time zone.
  const [local, setLocal] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocal(toLocal(defaultValue));
    setReady(true);
  }, [defaultValue]);
  const iso = local ? new Date(local).toISOString() : ready ? "" : (defaultValue ?? "");
  return (
    <>
      <input type="datetime-local" className="input" value={local} onChange={(e) => setLocal(e.target.value)} />
      <input type="hidden" name={name} value={iso} />
    </>
  );
}
