"use server";

import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { runAction, str, UserError, type ActionResult } from "@/server/action";
import { audit } from "@/server/audit";
import { dummyVerify, hashPassword, verifyPassword } from "@/server/auth/password";
import { createSession, destroySession, getCurrentUser, revokeUserSessions } from "@/server/auth/session";
import { clientIp } from "@/server/request";
import { rateLimit, resetRateLimit } from "@/server/security/rate-limit";
import { getSettings } from "@/server/settings";
import { displayNameSchema, emailSchema, passwordSchema, usernameSchema } from "@/server/validation";

const GENERIC_LOGIN_ERROR = "Wrong username or password.";

function safeNext(next: string) {
  // Only allow local paths, never "//evil.com" or absolute URLs (open redirect).
  return /^\/(?!\/)[\w\-./?=&%]*$/.test(next) ? next : "/dashboard";
}

export async function loginAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let dest = "/dashboard";
  const res = await runAction(async () => {
    const username = str(form, "username").trim().slice(0, 64);
    const password = str(form, "password").slice(0, 256);
    if (!username || !password) throw new UserError("Enter your username and password.");

    const ip = await clientIp();
    const ipOk = await rateLimit(`login-ip:${ip}`, 30, 15 * 60);
    const userOk = await rateLimit(`login-user:${username.toLowerCase()}`, 10, 15 * 60);
    if (!ipOk || !userOk) throw new UserError("Too many login attempts. Wait a few minutes and try again.");

    const db = await getDb();
    const [u] = await db
      .select({ id: users.id, passwordHash: users.passwordHash, banned: users.banned, mustChange: users.mustChangePassword })
      .from(users)
      .where(sql`lower(${users.username}) = ${username.toLowerCase()}`)
      .limit(1);

    const ok = u ? await verifyPassword(password, u.passwordHash) : await dummyVerify(password);
    if (!u || !ok) {
      await audit(null, "login.failed", { username: username.slice(0, 32), ip });
      throw new UserError(GENERIC_LOGIN_ERROR);
    }
    if (u.banned) throw new UserError("This account is disabled. Ask your instructor.");

    await resetRateLimit(`login-user:${username.toLowerCase()}`);
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
    await createSession(u.id);
    dest = u.mustChange ? "/profile?changePassword=1" : safeNext(str(form, "next"));
  });
  if (res.ok) redirect(dest);
  return res;
}

export async function logoutAction() {
  await runAction(async () => {
    await destroySession();
  });
  redirect("/");
}

const registerSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  displayName: displayNameSchema,
  password: passwordSchema,
});

export async function registerAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const res = await runAction(async () => {
    const s = await getSettings();
    if (!s.registrationOpen) throw new UserError("Registration is closed. Your instructor creates accounts.");
    const ip = await clientIp();
    if (!(await rateLimit(`register-ip:${ip}`, 5, 60 * 60))) throw new UserError("Too many sign-ups from this network. Try later.");
    if (str(form, "password") !== str(form, "confirm")) throw new UserError("The passwords do not match.");
    const data = registerSchema.parse({
      username: str(form, "username"),
      email: str(form, "email"),
      displayName: str(form, "displayName"),
      password: str(form, "password"),
    });
    const db = await getDb();
    const [u] = await db
      .insert(users)
      .values({
        username: data.username,
        email: data.email,
        displayName: data.displayName,
        passwordHash: await hashPassword(data.password),
        role: "student",
      })
      .returning({ id: users.id });
    await audit(u.id, "user.register", { username: data.username });
    await createSession(u.id);
  });
  if (res.ok) redirect("/dashboard");
  return res;
}

export async function changePasswordAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const me = await getCurrentUser();
    if (!me) throw new UserError("Please log in again.");
    if (!(await rateLimit(`pwchange:${me.id}`, 10, 15 * 60))) throw new UserError("Too many attempts. Try later.");
    const current = str(form, "current");
    const next = passwordSchema.parse(str(form, "password"));
    if (next !== str(form, "confirm")) throw new UserError("The new passwords do not match.");
    const db = await getDb();
    const [u] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, me.id));
    if (!u || !(await verifyPassword(current, u.hash))) throw new UserError("Your current password is wrong.");
    await db
      .update(users)
      .set({ passwordHash: await hashPassword(next), mustChangePassword: false })
      .where(eq(users.id, me.id));
    // Sign out every other device, then start a fresh session here.
    await revokeUserSessions(me.id);
    await createSession(me.id);
    await audit(me.id, "user.password_changed");
    return { ok: true, message: "Password changed." };
  });
}

export async function updateProfileAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const me = await getCurrentUser();
    if (!me) throw new UserError("Please log in again.");
    const displayName = displayNameSchema.parse(str(form, "displayName"));
    const db = await getDb();
    await db.update(users).set({ displayName }).where(eq(users.id, me.id));
    return { ok: true, message: "Profile saved." };
  });
}
