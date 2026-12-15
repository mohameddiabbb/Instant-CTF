/**
 * Loads the challenge catalog into the database (replaces the original
 * scoreboard/load_challenges.py for CTFd). Safe to run again: challenges are
 * matched by their identifier (W1, N3, ROOT ...) and updated in place; flags
 * and hints are replaced; solves are kept.
 *
 *   npm run db:seed                         # uses ../challenges/catalog/challenges.json
 *   npm run db:seed -- --file path.json --target http://10.0.0.5:8080
 *
 * Also creates the first admin if there is none (ADMIN_USERNAME / ADMIN_PASSWORD,
 * or a generated password printed once).
 */
import "./env";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { eq, sql } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { challenges, environments, flags, hints, users } from "../src/db/schema";
import { flagDigest, flagPreview } from "../src/server/flags";
import { generatePassword, hashPassword } from "../src/server/auth/password";

type CatalogChallenge = {
  id: string;
  name: string;
  category: string;
  value: number;
  description: string;
  flag?: string;
  flags?: string[];
  hints?: (string | { title?: string; content: string; cost?: number })[];
  state?: "visible" | "hidden";
  difficulty?: "beginner" | "medium" | "hard";
  instructor_notes?: string;
  sort?: number;
  case_insensitive?: boolean;
};
type Catalog = { target?: string; challenges: CatalogChallenge[] };

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

export async function seed(url: string, catalogPath: string, target: string | null, log = console.log) {
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8")) as Catalog;
  const { db, close } = await createDb(url);
  try {
    // One shared lab: the full event box (web app + privesc) from challenges/privesc-box.
    const labUrl = target ?? process.env.CTF_TARGET_URL ?? null;
    const [env] = await db
      .insert(environments)
      .values({
        slug: "instant-portal",
        name: "Instant Portal event box",
        kind: "static",
        baseUrl: labUrl,
        healthPath: "/",
        template: "ctf-box",
        description: "Full event box: challenges/privesc-box/docker-compose.full.yml (portal :8080, ssh :2222).",
      })
      .onConflictDoUpdate({
        target: environments.slug,
        set: labUrl ? { baseUrl: labUrl } : { slug: sql`excluded.slug` },
      })
      .returning({ id: environments.id });

    let total = 0;
    for (const [i, c] of catalog.challenges.entries()) {
      const values = {
        slug: c.id,
        name: c.name,
        category: c.category,
        value: Math.trunc(c.value),
        description: c.description,
        state: c.state ?? ("visible" as const),
        difficulty: c.difficulty ?? ("beginner" as const),
        instructorNotes: c.instructor_notes ?? "",
        sortOrder: c.sort ?? (i + 1) * 10,
        environmentId: env.id,
        updatedAt: new Date(),
      };
      const [row] = await db
        .insert(challenges)
        .values(values)
        .onConflictDoUpdate({ target: challenges.slug, set: values })
        .returning({ id: challenges.id });

      await db.delete(flags).where(eq(flags.challengeId, row.id));
      const list = c.flags ?? (c.flag ? [c.flag] : []);
      const cs = !c.case_insensitive;
      for (const f of list) {
        await db.insert(flags).values({ challengeId: row.id, digest: flagDigest(f, cs), caseSensitive: cs, preview: flagPreview(f) });
      }
      await db.delete(hints).where(eq(hints.challengeId, row.id));
      for (const [j, h] of (c.hints ?? []).entries()) {
        const hint = typeof h === "string" ? { content: h } : h;
        await db.insert(hints).values({
          challengeId: row.id,
          title: hint.title ?? `Hint ${j + 1}`,
          content: hint.content,
          cost: Math.trunc(("cost" in hint && hint.cost) || 0),
          sortOrder: j,
        });
      }
      total += values.value;
      log(`  ${c.id.padEnd(9)} ${c.name.padEnd(18)} ${c.category.padEnd(8)} ${String(values.value).padStart(4)} pts  ${list.length} flag(s)`);
    }
    log(`Loaded ${catalog.challenges.length} challenges, ${total} points on offer.`);
    if (!labUrl) log("Note: no lab URL set. Pass --target http://<lab-host>:8080 or set it later in Admin > Labs.");

    const [{ n }] = await db.select({ n: sql<number>`COUNT(*)::int` }).from(users).where(eq(users.role, "admin"));
    if (Number(n) === 0) {
      const username = process.env.ADMIN_USERNAME || "admin";
      const supplied = process.env.ADMIN_PASSWORD;
      const password = supplied || generatePassword(16);
      await db.insert(users).values({
        username,
        email: process.env.ADMIN_EMAIL || null,
        role: "admin",
        passwordHash: await hashPassword(password),
        mustChangePassword: !supplied,
      });
      log(`Created admin '${username}'.` + (supplied ? " (password from ADMIN_PASSWORD)" : ` Password (shown once): ${password}`));
    }
  } finally {
    await close();
  }
}

if (require.main === module) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }
  const file = resolve(arg("file") ?? process.env.CHALLENGE_CATALOG ?? resolve(__dirname, "../../challenges/catalog/challenges.json"));
  seed(url, file, arg("target") ?? null).catch((e) => {
    console.error("Seed failed:", e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
