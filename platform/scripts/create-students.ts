/**
 * Create student accounts from a CSV (name,email,password), like the original
 * scoreboard/create_students.py. Blank passwords are generated. Existing names
 * are skipped. Logins are appended to the output CSV (INSTRUCTOR ONLY, ignored by git).
 *
 *   npm run students -- ../private/students.csv [../private/student_logins.csv]
 *
 * The Admin > Students page offers the same import in the browser.
 */
import "./env";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { sql } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { users } from "../src/db/schema";
import { generatePassword, hashPassword } from "../src/server/auth/password";

async function main() {
  const url = process.env.DATABASE_URL;
  const src = process.argv[2];
  if (!url || !src) {
    console.error("Usage: DATABASE_URL=... npm run students -- students.csv [logins.csv]");
    process.exit(1);
  }
  const out = resolve(process.argv[3] ?? resolve(dirname(resolve(src)), "student_logins.csv"));
  const lines = readFileSync(src, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const { db, close } = await createDb(url);
  mkdirSync(dirname(out), { recursive: true });
  if (!existsSync(out)) appendFileSync(out, "name,email,password\n");
  let made = 0;
  try {
    for (const [i, line] of lines.entries()) {
      const [name = "", email = "", pw = ""] = line.split(",").map((s) => s.trim());
      if (!name || (i === 0 && name.toLowerCase() === "name")) continue;
      if (!/^[A-Za-z0-9_.-]{2,32}$/.test(name)) {
        console.log(`  skip   ${name} (invalid name)`);
        continue;
      }
      const exists = await db.select({ id: users.id }).from(users).where(sql`lower(${users.username}) = ${name.toLowerCase()}`);
      if (exists.length) {
        console.log(`  skip   ${name} (already exists)`);
        continue;
      }
      const password = pw || generatePassword();
      await db.insert(users).values({ username: name, email: email || null, role: "student", passwordHash: await hashPassword(password) });
      // Saved immediately, so a crash never leaves accounts whose passwords nobody has.
      appendFileSync(out, `${name},${email},${password}\n`);
      made++;
      console.log(`  create ${name}`);
    }
  } finally {
    await close();
  }
  console.log(`Done: ${made} created. Logins saved to ${out}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
