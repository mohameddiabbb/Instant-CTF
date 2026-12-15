import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { challenges, flags, hintUnlocks, hints, submissions, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { submitFlag } from "@/server/challenges";
import { flagDigest } from "@/server/flags";
import { getScoreboard } from "@/server/scoring";
import { rateLimit } from "@/server/security/rate-limit";
import { saveSettings } from "@/server/settings";
import { freshDb } from "./helpers";

let db: Db;
let alice: number, bob: number, carol: number, admin: number;

beforeAll(async () => {
  db = await freshDb();
  const pw = await hashPassword("password-123");
  const ins = async (username: string, role: "student" | "admin" = "student") =>
    (await db.insert(users).values({ username, passwordHash: pw, role }).returning({ id: users.id }))[0].id;
  alice = await ins("alice");
  bob = await ins("bob");
  carol = await ins("carol");
  admin = await ins("teacher", "admin");
  const mk = async (slug: string, value: number, flag: string, state: "visible" | "hidden" = "visible") => {
    const [c] = await db.insert(challenges).values({ slug, name: slug, category: "Web", value, description: "Target: {target}", state }).returning({ id: challenges.id });
    await db.insert(flags).values({ challengeId: c.id, digest: flagDigest(flag), caseSensitive: true });
    return c.id;
  };
  await mk("W1", 50, "INSTANT{robots_know_the_secrets}");
  await mk("W2", 100, "INSTANT{never_leave_backups_in_webroot}");
  const w3 = await mk("W3", 200, "INSTANT{3rr0r_b4s3d_sqli}");
  await mk("SECRET", 500, "INSTANT{hidden}", "hidden");
  const [h] = await db.insert(hints).values({ challengeId: w3, title: "Hint", content: "x", cost: 25 }).returning({ id: hints.id });
  await db.insert(hintUnlocks).values({ userId: carol, hintId: h.id, cost: 25 });
});

const submit = (userId: number, slug: string, flag: string, isAdmin = false) =>
  submitFlag({ userId, isAdmin, slug, flag, ip: "127.0.0.1" });

describe("passwords", () => {
  it("hashes with bcrypt and verifies", async () => {
    const h = await hashPassword("correct horse");
    expect(h).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword("correct horse", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
  });
});

describe("flag submission", () => {
  it("rejects a wrong flag and records it without awarding points", async () => {
    expect((await submit(alice, "W1", "INSTANT{nope}")).status).toBe("incorrect");
    const rows = await db.select().from(submissions).where(eq(submissions.userId, alice));
    expect(rows).toHaveLength(1);
    expect(rows[0].correct).toBe(false);
    expect(rows[0].provided).toBe("INSTANT{nope}");
  });

  it("accepts the right flag once and never stores it", async () => {
    expect(await submit(alice, "W1", "INSTANT{robots_know_the_secrets}")).toEqual({ status: "correct", points: 50 });
    expect((await submit(alice, "W1", "INSTANT{robots_know_the_secrets}")).status).toBe("already-solved");
    const rows = await db.select().from(submissions).where(eq(submissions.correct, true));
    expect(rows.every((r) => r.provided === null)).toBe(true);
  });

  it("hides hidden challenges from students but not from admins", async () => {
    expect((await submit(alice, "SECRET", "INSTANT{hidden}")).status).toBe("not-found");
    expect((await submit(admin, "SECRET", "INSTANT{hidden}", true)).status).toBe("correct");
  });

  it("does not accept one challenge's flag for another", async () => {
    expect((await submit(bob, "W2", "INSTANT{robots_know_the_secrets}")).status).toBe("incorrect");
  });

  it("closes submissions outside the event window, except for admins", async () => {
    await saveSettings({ endAt: new Date(Date.now() - 60_000).toISOString() });
    expect((await submit(bob, "W2", "INSTANT{never_leave_backups_in_webroot}")).status).toBe("closed");
    expect((await submit(admin, "W2", "INSTANT{never_leave_backups_in_webroot}", true)).status).toBe("correct");
    await saveSettings({ endAt: null });
  });

  it("rate-limits brute force per user", async () => {
    await saveSettings({ wrongSubmissionsPerMinute: 3 });
    const results = [];
    for (let i = 0; i < 5; i++) results.push((await submit(carol, "W2", `INSTANT{guess${i}}`)).status);
    expect(results.slice(0, 3).every((s) => s === "incorrect")).toBe(true);
    expect(results.slice(3)).toEqual(["rate-limited", "rate-limited"]);
    await saveSettings({ wrongSubmissionsPerMinute: 10 });
  });
});

describe("scoreboard", () => {
  it("ranks by points, breaks ties by earliest last solve, excludes admins, subtracts hint costs", async () => {
    // alice: W1 (50). bob: W1 later (50). carol: W3 (200) - 25 hint = 175.
    await new Promise((r) => setTimeout(r, 20));
    expect((await submit(bob, "W1", "INSTANT{robots_know_the_secrets}")).status).toBe("correct");
    await db.delete(submissions).where(eq(submissions.userId, carol)); // clear the rate-limit test noise
    await db.execute(`DELETE FROM rate_limits`);
    expect((await submit(carol, "W3", "INSTANT{3rr0r_b4s3d_sqli}")).status).toBe("correct");

    const board = await getScoreboard();
    expect(board.map((r) => [r.username, r.score, r.rank])).toEqual([
      ["carol", 175, 1],
      ["alice", 50, 2],
      ["bob", 50, 3],
    ]);
    expect(board.find((r) => r.username === "teacher")).toBeUndefined();
  });

  it("freezes: solves after the freeze time are not counted", async () => {
    const board = await getScoreboard({ until: new Date(Date.now() - 3_600_000) });
    expect(board.every((r) => r.score === 0)).toBe(true);
  });

  it("hides hidden and banned students", async () => {
    await db.update(users).set({ hidden: true }).where(eq(users.id, bob));
    await db.update(users).set({ banned: true }).where(eq(users.id, alice));
    const names = (await getScoreboard()).map((r) => r.username);
    expect(names).toEqual(["carol"]);
    expect((await getScoreboard({ includeHidden: true })).map((r) => r.username)).toContain("bob");
  });
});

describe("rate limiter", () => {
  it("allows up to the limit inside a window", async () => {
    const r = [];
    for (let i = 0; i < 4; i++) r.push(await rateLimit("test:key", 3, 60));
    expect(r).toEqual([true, true, true, false]);
  });
});

describe("challenge listing", () => {
  it("counts solves per challenge and never exposes flags", async () => {
    const { listChallengesForUser } = await import("@/server/challenges");
    const list = await listChallengesForUser(carol);
    const byslug = Object.fromEntries(list.map((c) => [c.slug, c]));
    // W1 solved by alice (banned now) and bob (hidden) -> banned excluded; W3 by carol.
    expect(byslug.W1.solveCount).toBe(1);
    expect(byslug.W3.solveCount).toBe(1);
    expect(byslug.W2.solveCount).toBe(0);
    expect(byslug.W3.solvedAt).toBeTruthy();
    expect(byslug.SECRET).toBeUndefined();
    expect(JSON.stringify(list)).not.toMatch(/INSTANT\{|digest|instructorNotes/);
  });
});
