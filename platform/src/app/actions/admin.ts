"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { challenges, environments, flags, hints, solves, users } from "@/db/schema";
import { runAction, str, UserError, type ActionResult } from "@/server/action";
import { audit } from "@/server/audit";
import { generatePassword, hashPassword } from "@/server/auth/password";
import { requireAdmin, revokeUserSessions } from "@/server/auth/session";
import { flagDigest, flagPreview } from "@/server/flags";
import { saveSettings } from "@/server/settings";
import {
  checkbox,
  displayNameSchema,
  emailSchema,
  flagSchema,
  httpUrlSchema,
  idSchema,
  optionalDateSchema,
  passwordSchema,
  slugSchema,
  usernameSchema,
} from "@/server/validation";

/* ------------------------------------------------------------------ users */

export async function createUserAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const username = usernameSchema.parse(str(form, "username"));
    const email = emailSchema.parse(str(form, "email"));
    const displayName = displayNameSchema.parse(str(form, "displayName"));
    const role = z.enum(["student", "admin"]).parse(str(form, "role") || "student");
    const typed = str(form, "password");
    const password = typed ? passwordSchema.parse(typed) : generatePassword();
    const db = await getDb();
    const [u] = await db
      .insert(users)
      .values({
        username,
        email,
        displayName,
        role,
        passwordHash: await hashPassword(password),
        mustChangePassword: checkbox(form.get("mustChange")),
      })
      .returning({ id: users.id });
    await audit(admin.id, "admin.user.create", { userId: u.id, username, role });
    revalidatePath("/admin/users");
    return {
      ok: true,
      message: `Created ${username}.`,
      data: { logins: [{ username, email: email ?? "", password }] },
    };
  });
}

/** Bulk import like the original create_students.py: lines of name,email,password. */
export async function bulkCreateUsersAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const text = str(form, "csv").slice(0, 100_000);
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) throw new UserError("Paste at least one line.");
    if (lines.length > 500) throw new UserError("At most 500 students per import.");
    const db = await getDb();
    const created: { username: string; email: string; password: string }[] = [];
    const skipped: string[] = [];
    for (const [i, line] of lines.entries()) {
      const [rawName = "", rawEmail = "", rawPw = ""] = line.split(",").map((c) => c.trim());
      if (i === 0 && rawName.toLowerCase() === "name") continue; // header row
      const name = usernameSchema.safeParse(rawName);
      if (!name.success) {
        skipped.push(`${rawName || "(blank)"}: invalid name`);
        continue;
      }
      const email = emailSchema.safeParse(rawEmail);
      if (!email.success) {
        skipped.push(`${rawName}: invalid email`);
        continue;
      }
      const password = rawPw ? passwordSchema.safeParse(rawPw) : { success: true as const, data: generatePassword() };
      if (!password.success) {
        skipped.push(`${rawName}: password too short`);
        continue;
      }
      const exists = await db
        .select({ id: users.id })
        .from(users)
        .where(sql`lower(${users.username}) = ${name.data.toLowerCase()}`)
        .limit(1);
      if (exists.length) {
        skipped.push(`${name.data}: already exists`);
        continue;
      }
      try {
        await db.insert(users).values({
          username: name.data,
          email: email.data,
          passwordHash: await hashPassword(password.data),
          role: "student",
          mustChangePassword: checkbox(form.get("mustChange")),
        });
        created.push({ username: name.data, email: email.data ?? "", password: password.data });
      } catch {
        skipped.push(`${name.data}: email already in use`);
      }
    }
    await audit(admin.id, "admin.user.bulk_create", { created: created.length, skipped: skipped.length });
    revalidatePath("/admin/users");
    return {
      ok: created.length > 0,
      message: `Created ${created.length}, skipped ${skipped.length}.`,
      data: { logins: created, skipped },
    };
  });
}

export async function updateUserAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = idSchema.parse(str(form, "id"));
    const role = z.enum(["student", "admin"]).parse(str(form, "role"));
    const banned = checkbox(form.get("banned"));
    const hidden = checkbox(form.get("hidden"));
    if (id === admin.id && (role !== "admin" || banned)) {
      throw new UserError("You cannot remove your own admin access or ban yourself.");
    }
    const db = await getDb();
    const [before] = await db.select({ role: users.role, banned: users.banned }).from(users).where(eq(users.id, id));
    if (!before) throw new UserError("User not found.");
    await db
      .update(users)
      .set({
        username: usernameSchema.parse(str(form, "username")),
        email: emailSchema.parse(str(form, "email")),
        displayName: displayNameSchema.parse(str(form, "displayName")),
        role,
        banned,
        hidden,
      })
      .where(eq(users.id, id));
    if (before.role !== role || (!before.banned && banned)) await revokeUserSessions(id);
    await audit(admin.id, "admin.user.update", { userId: id, role, banned, hidden });
    revalidatePath("/admin/users");
    return { ok: true, message: "Saved." };
  });
}

export async function resetUserPasswordAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = idSchema.parse(str(form, "id"));
    const typed = str(form, "password");
    const password = typed ? passwordSchema.parse(typed) : generatePassword();
    const db = await getDb();
    const updated = await db
      .update(users)
      .set({ passwordHash: await hashPassword(password), mustChangePassword: checkbox(form.get("mustChange")) })
      .where(eq(users.id, id))
      .returning({ username: users.username, email: users.email });
    if (!updated.length) throw new UserError("User not found.");
    await revokeUserSessions(id);
    await audit(admin.id, "admin.user.reset_password", { userId: id });
    return {
      ok: true,
      message: "Password reset. Their other sessions were signed out.",
      data: { logins: [{ username: updated[0].username, email: updated[0].email ?? "", password }] },
    };
  });
}

export async function deleteUserAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let done = false;
  const res = await runAction(async () => {
    const admin = await requireAdmin();
    const id = idSchema.parse(str(form, "id"));
    if (id === admin.id) throw new UserError("You cannot delete your own account.");
    if (str(form, "confirm") !== "DELETE") throw new UserError('Type DELETE to confirm.');
    const db = await getDb();
    await db.delete(users).where(eq(users.id, id));
    await audit(admin.id, "admin.user.delete", { userId: id });
    done = true;
  });
  if (done) redirect("/admin/users");
  return res;
}

export async function clearUserSolvesAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = idSchema.parse(str(form, "id"));
    const challengeId = idSchema.parse(str(form, "challengeId"));
    const db = await getDb();
    await db.delete(solves).where(and(eq(solves.userId, id), eq(solves.challengeId, challengeId)));
    await audit(admin.id, "admin.solve.remove", { userId: id, challengeId });
    revalidatePath(`/admin/users/${id}`);
    return { ok: true, message: "Solve removed." };
  });
}

/** Manually award a solve (e.g. a flag submitted on paper during an outage). */
export async function awardSolveAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = idSchema.parse(str(form, "id"));
    const challengeId = idSchema.parse(str(form, "challengeId"));
    const db = await getDb();
    await db.insert(solves).values({ userId: id, challengeId }).onConflictDoNothing();
    await audit(admin.id, "admin.solve.award", { userId: id, challengeId });
    revalidatePath(`/admin/users/${id}`);
    return { ok: true, message: "Solve awarded." };
  });
}

/* ------------------------------------------------------------- challenges */

const challengeSchema = z.object({
  slug: slugSchema,
  name: z.string().trim().min(1).max(80),
  category: z.string().trim().min(1).max(40),
  difficulty: z.enum(["beginner", "medium", "hard"]),
  value: z.coerce.number().int().min(0).max(10_000),
  description: z.string().max(10_000),
  state: z.enum(["visible", "hidden"]),
  sortOrder: z.coerce.number().int().min(0).max(100_000),
  environmentId: z
    .string()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number().int().positive().nullable()),
  instructorNotes: z.string().max(10_000),
});

function readChallenge(form: FormData) {
  return challengeSchema.parse({
    slug: str(form, "slug"),
    name: str(form, "name"),
    category: str(form, "category"),
    difficulty: str(form, "difficulty") || "beginner",
    value: str(form, "value"),
    description: str(form, "description"),
    state: str(form, "state") || "hidden",
    sortOrder: str(form, "sortOrder") || "0",
    environmentId: str(form, "environmentId"),
    instructorNotes: str(form, "instructorNotes"),
  });
}

export async function createChallengeAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let newId = 0;
  const res = await runAction(async () => {
    const admin = await requireAdmin();
    const data = readChallenge(form);
    const db = await getDb();
    const [c] = await db.insert(challenges).values(data).returning({ id: challenges.id });
    const flag = str(form, "flag");
    if (flag) {
      const f = flagSchema.parse(flag);
      const cs = !checkbox(form.get("caseInsensitive"));
      await db.insert(flags).values({ challengeId: c.id, digest: flagDigest(f, cs), caseSensitive: cs, preview: flagPreview(f) });
    }
    await audit(admin.id, "admin.challenge.create", { challengeId: c.id, slug: data.slug });
    newId = c.id;
  });
  if (newId) redirect(`/admin/challenges/${newId}`);
  return res;
}

export async function updateChallengeAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = idSchema.parse(str(form, "id"));
    const data = readChallenge(form);
    const db = await getDb();
    await db.update(challenges).set({ ...data, updatedAt: new Date() }).where(eq(challenges.id, id));
    await audit(admin.id, "admin.challenge.update", { challengeId: id, slug: data.slug });
    revalidatePath("/challenges");
    revalidatePath(`/admin/challenges/${id}`);
    return { ok: true, message: "Challenge saved." };
  });
}

export async function deleteChallengeAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let done = false;
  const res = await runAction(async () => {
    const admin = await requireAdmin();
    const id = idSchema.parse(str(form, "id"));
    if (str(form, "confirm") !== "DELETE") throw new UserError("Type DELETE to confirm. This also removes its solves.");
    const db = await getDb();
    await db.delete(challenges).where(eq(challenges.id, id));
    await audit(admin.id, "admin.challenge.delete", { challengeId: id });
    done = true;
  });
  if (done) redirect("/admin/challenges");
  return res;
}

export async function addFlagAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const challengeId = idSchema.parse(str(form, "challengeId"));
    const f = flagSchema.parse(str(form, "flag"));
    const cs = !checkbox(form.get("caseInsensitive"));
    const db = await getDb();
    await db.insert(flags).values({ challengeId, digest: flagDigest(f, cs), caseSensitive: cs, preview: flagPreview(f) });
    await audit(admin.id, "admin.flag.add", { challengeId });
    revalidatePath(`/admin/challenges/${challengeId}`);
    return { ok: true, message: "Flag added. Only its fingerprint is stored." };
  });
}

export async function deleteFlagAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = idSchema.parse(str(form, "id"));
    const db = await getDb();
    const [f] = await db.delete(flags).where(eq(flags.id, id)).returning({ challengeId: flags.challengeId });
    await audit(admin.id, "admin.flag.delete", { flagId: id });
    if (f) revalidatePath(`/admin/challenges/${f.challengeId}`);
    return { ok: true, message: "Flag removed." };
  });
}

export async function addHintAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const challengeId = idSchema.parse(str(form, "challengeId"));
    const data = z
      .object({
        title: z.string().trim().min(1).max(80),
        content: z.string().trim().min(1).max(4000),
        cost: z.coerce.number().int().min(0).max(10_000),
      })
      .parse({ title: str(form, "title") || "Hint", content: str(form, "content"), cost: str(form, "cost") || "0" });
    const db = await getDb();
    await db.insert(hints).values({ challengeId, ...data });
    await audit(admin.id, "admin.hint.add", { challengeId });
    revalidatePath(`/admin/challenges/${challengeId}`);
    return { ok: true, message: "Hint added." };
  });
}

export async function deleteHintAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = idSchema.parse(str(form, "id"));
    const db = await getDb();
    const [h] = await db.delete(hints).where(eq(hints.id, id)).returning({ challengeId: hints.challengeId });
    await audit(admin.id, "admin.hint.delete", { hintId: id });
    if (h) revalidatePath(`/admin/challenges/${h.challengeId}`);
    return { ok: true, message: "Hint removed." };
  });
}

/* ----------------------------------------------------------- environments */

const environmentSchema = z.object({
  slug: slugSchema,
  name: z.string().trim().min(1).max(80),
  kind: z.enum(["static", "orchestrated", "none"]),
  baseUrl: httpUrlSchema,
  healthPath: z.string().trim().max(200).regex(/^(\/[^\s]*)?$/, "must start with / (or be empty to skip the check)"),
  template: z
    .string()
    .trim()
    .max(64)
    .transform((v) => v || null),
  description: z.string().max(4000),
});

function readEnvironment(form: FormData) {
  return environmentSchema.parse({
    slug: str(form, "slug"),
    name: str(form, "name"),
    kind: str(form, "kind") || "static",
    baseUrl: str(form, "baseUrl"),
    healthPath: str(form, "healthPath"),
    template: str(form, "template"),
    description: str(form, "description"),
  });
}

export async function saveEnvironmentAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const data = { ...readEnvironment(form), enabled: checkbox(form.get("enabled")) };
    const id = str(form, "id");
    const db = await getDb();
    if (id) {
      await db.update(environments).set(data).where(eq(environments.id, idSchema.parse(id)));
    } else {
      await db.insert(environments).values(data);
    }
    await audit(admin.id, "admin.environment.save", { slug: data.slug });
    revalidatePath("/admin/environments");
    return { ok: true, message: "Lab saved." };
  });
}

export async function deleteEnvironmentAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const id = idSchema.parse(str(form, "id"));
    const db = await getDb();
    await db.delete(environments).where(eq(environments.id, id));
    await audit(admin.id, "admin.environment.delete", { environmentId: id });
    revalidatePath("/admin/environments");
    return { ok: true, message: "Lab removed. Its challenges now have no lab." };
  });
}

/* --------------------------------------------------------------- settings */

export async function saveSettingsAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await requireAdmin();
    const data = z
      .object({
        ctfName: z.string().trim().min(1).max(80),
        tagline: z.string().trim().max(300),
        announcement: z.string().trim().max(2000),
        startAt: optionalDateSchema,
        endAt: optionalDateSchema,
        freezeAt: optionalDateSchema,
        wrongSubmissionsPerMinute: z.coerce.number().int().min(1).max(1000),
      })
      .parse({
        ctfName: str(form, "ctfName"),
        tagline: str(form, "tagline"),
        announcement: str(form, "announcement"),
        startAt: str(form, "startAt"),
        endAt: str(form, "endAt"),
        freezeAt: str(form, "freezeAt"),
        wrongSubmissionsPerMinute: str(form, "wrongSubmissionsPerMinute") || "10",
      });
    if (data.startAt && data.endAt && data.startAt >= data.endAt) throw new UserError("The end must be after the start.");
    await saveSettings({
      ...data,
      registrationOpen: checkbox(form.get("registrationOpen")),
      scoreboardPublic: checkbox(form.get("scoreboardPublic")),
    });
    await audit(admin.id, "admin.settings.save");
    revalidatePath("/", "layout");
    return { ok: true, message: "Settings saved." };
  });
}
