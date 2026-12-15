import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { assertSameOrigin, SecurityError } from "./request";

export type ActionResult = {
  ok: boolean;
  message?: string;
  /** Extra data for the form, e.g. generated passwords to show once. */
  data?: Record<string, unknown>;
};

export const initialResult: ActionResult = { ok: false };

export class UserError extends Error {}

/**
 * Wraps every Server Action: same-origin check, validation errors turned into
 * friendly messages, and nothing internal leaked to the browser.
 */
export async function runAction(fn: () => Promise<ActionResult | void>): Promise<ActionResult> {
  try {
    await assertSameOrigin();
    return (await fn()) ?? { ok: true };
  } catch (e) {
    unstable_rethrow(e); // let redirect()/notFound() through
    if (e instanceof ZodError) {
      const first = e.issues[0];
      const field = first?.path?.join(".");
      return { ok: false, message: field ? `${field}: ${first?.message}` : (first?.message ?? "Invalid input") };
    }
    if (e instanceof UserError || e instanceof SecurityError) return { ok: false, message: e.message };
    if (isUniqueViolation(e)) return { ok: false, message: "That name or email is already in use." };
    console.error("[action] unexpected error", e);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

function isUniqueViolation(e: unknown): boolean {
  let cur: unknown = e;
  for (let i = 0; i < 4 && cur; i++) {
    const c = cur as { code?: string; cause?: unknown };
    if (c.code === "23505") return true;
    cur = c.cause;
  }
  return false;
}

export function str(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
}
