"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { launchLabAction, resetLabAction, submitFlagAction, unlockHintAction } from "@/app/actions/play";
import type { ActionResult } from "./forms";

function Btn({ children, className = "btn" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} type="submit">
      {pending ? "Working…" : children}
    </button>
  );
}

export function FlagForm({ slug, solved }: { slug: string; solved: boolean }) {
  const [state, action] = useActionState<ActionResult, FormData>(submitFlagAction, { ok: false });
  const isSolved = solved || state.data?.solved === true;
  if (isSolved && state.ok) {
    return <p className="rounded-lg border border-ok/40 bg-ok/10 px-4 py-3 text-ok" role="status">{state.message}</p>;
  }
  if (isSolved) {
    return <p className="rounded-lg border border-ok/40 bg-ok/10 px-4 py-3 text-ok">Solved. Nice work.</p>;
  }
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="challenge" value={slug} />
      <label className="label" htmlFor="flag">Submit flag</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="flag"
          name="flag"
          className="input font-mono"
          placeholder="INSTANT{...}"
          autoComplete="off"
          spellCheck={false}
          required
          maxLength={256}
        />
        <Btn>Submit</Btn>
      </div>
      {state.message && (
        <p role="status" className={`text-sm ${state.ok ? "text-ok" : "text-danger"}`}>{state.message}</p>
      )}
    </form>
  );
}

export function HintUnlock({ hintId, cost }: { hintId: number; cost: number }) {
  const [state, action] = useActionState<ActionResult, FormData>(unlockHintAction, { ok: false });
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (cost > 0 && !window.confirm(`Unlocking this hint costs ${cost} points. Continue?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="hintId" value={hintId} />
      <Btn className="btn-ghost py-1 text-xs">{cost > 0 ? `Unlock (−${cost} pts)` : "Show hint"}</Btn>
      {state.message && <span className="ml-2 text-xs text-danger">{state.message}</span>}
    </form>
  );
}

export function LabButtons({ slug, canLaunch, canReset }: { slug: string; canLaunch: boolean; canReset: boolean }) {
  const [launchState, launch] = useActionState<ActionResult, FormData>(launchLabAction, { ok: false });
  const [resetState, reset] = useActionState<ActionResult, FormData>(resetLabAction, { ok: false });
  const msg = launchState.message ?? resetState.message;
  const ok = launchState.message ? launchState.ok : resetState.ok;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {canLaunch && (
          <form action={launch}>
            <input type="hidden" name="challenge" value={slug} />
            <Btn>Start my lab</Btn>
          </form>
        )}
        {canReset && (
          <form
            action={reset}
            onSubmit={(e) => {
              if (!window.confirm("Stop your lab? Anything you changed on it will be lost.")) e.preventDefault();
            }}
          >
            <input type="hidden" name="challenge" value={slug} />
            <Btn className="btn-ghost">Stop / reset lab</Btn>
          </form>
        )}
      </div>
      {msg && <p className={`text-sm ${ok ? "text-ok" : "text-danger"}`}>{msg}</p>}
    </div>
  );
}
