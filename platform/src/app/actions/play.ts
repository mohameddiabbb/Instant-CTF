"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { challenges, environments } from "@/db/schema";
import { runAction, str, UserError, type ActionResult } from "@/server/action";
import { requireUser } from "@/server/auth/session";
import { submitFlag, unlockHint } from "@/server/challenges";
import { launchLab, resetLab } from "@/server/infra/adapter";
import { clientIp } from "@/server/request";
import { rateLimit } from "@/server/security/rate-limit";
import { flagSchema, idSchema, slugSchema } from "@/server/validation";

export async function submitFlagAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const me = await requireUser();
    const slug = slugSchema.parse(str(form, "challenge"));
    const flag = flagSchema.parse(str(form, "flag"));
    const out = await submitFlag({ userId: me.id, isAdmin: me.role === "admin", slug, flag, ip: await clientIp() });
    switch (out.status) {
      case "correct":
        revalidatePath("/challenges");
        return { ok: true, message: `Correct! +${out.points} points.`, data: { solved: true } };
      case "already-solved":
        return { ok: true, message: "You already solved this challenge.", data: { solved: true } };
      case "incorrect":
        return { ok: false, message: "Incorrect flag. Flags look like INSTANT{...} and are case sensitive." };
      case "rate-limited":
        return { ok: false, message: "Too many attempts. Wait a minute before trying again." };
      case "closed":
        return { ok: false, message: out.reason };
      default:
        return { ok: false, message: "Challenge not found." };
    }
  });
}

export async function unlockHintAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const me = await requireUser();
    const id = idSchema.parse(str(form, "hintId"));
    if (!(await unlockHint(me.id, id))) throw new UserError("Hint not available.");
    revalidatePath("/challenges/[slug]", "page");
    return { ok: true };
  });
}

async function envForChallenge(slug: string) {
  const db = await getDb();
  const [row] = await db
    .select({ env: environments })
    .from(challenges)
    .innerJoin(environments, eq(environments.id, challenges.environmentId))
    .where(eq(challenges.slug, slug))
    .limit(1);
  if (!row) throw new UserError("This challenge has no lab.");
  return row.env;
}

export async function launchLabAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const me = await requireUser();
    if (!(await rateLimit(`lab:${me.id}`, 5, 10 * 60))) throw new UserError("Too many lab requests. Wait a few minutes.");
    const env = await envForChallenge(slugSchema.parse(str(form, "challenge")));
    try {
      await launchLab(env, me.id);
    } catch (e) {
      console.error("[lab] launch failed", e);
      throw new UserError("The lab could not be started right now. You can still submit flags; tell your instructor.");
    }
    revalidatePath("/challenges/[slug]", "page");
    return { ok: true, message: "Lab started. It may take up to a minute to come online." };
  });
}

export async function resetLabAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const me = await requireUser();
    if (!(await rateLimit(`lab:${me.id}`, 5, 10 * 60))) throw new UserError("Too many lab requests. Wait a few minutes.");
    const env = await envForChallenge(slugSchema.parse(str(form, "challenge")));
    try {
      await resetLab(env, me.id);
    } catch (e) {
      console.error("[lab] reset failed", e);
      throw new UserError("The lab could not be reset right now.");
    }
    revalidatePath("/challenges/[slug]", "page");
    return { ok: true, message: "Lab stopped. Start it again for a clean copy." };
  });
}
