// In-memory Postgres (PGlite, WebAssembly) that lives inside this lab only.
// - No connection string, no credentials, no network: the lab cannot reach
//   the platform database or anything else through SQL.
// - Seeded fresh on every cold start with dummy training data.
// - Vulnerable queries run as a read-only role inside a transaction that is
//   always rolled back, and only one statement is allowed per query (extended
//   protocol), so students cannot break the shared lab for each other.
import { PGlite } from "@electric-sql/pglite";
import { flag } from "./flags.mjs";

let ready = null;

async function seed(db) {
  await db.exec(`
    CREATE TABLE users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(64),
      password VARCHAR(255),
      pw_md5 VARCHAR(64),
      role VARCHAR(16),
      email VARCHAR(128)
    );
    INSERT INTO users (username, password, pw_md5, role, email) VALUES
      ('admin', 'Sup3rSecret!Admin', md5('Sup3rSecret!Admin'), 'admin', 'admin@instant.local'),
      ('alice', 'password123',       md5('password123'),       'user',  'alice@instant.local'),
      ('bob',   'letmein',           md5('letmein'),           'user',  'bob@instant.local'),
      ('guest', 'guest',             md5('guest'),             'user',  'guest@instant.local');

    CREATE TABLE products (id SERIAL PRIMARY KEY, name VARCHAR(128), price VARCHAR(32));
    INSERT INTO products (name, price) VALUES
      ('Instant Starter License', '$29'),
      ('Instant Pro License', '$99'),
      ('Instant Enterprise License', '$499'),
      ('Instant Support Pack', '$149'),
      ('Instant Training Credits', '$49');

    CREATE TABLE invoices (id SERIAL PRIMARY KEY, user_id INT, customer VARCHAR(128), amount VARCHAR(32), notes TEXT);
    CREATE TABLE feedback (
      id SERIAL PRIMARY KEY, author VARCHAR(64), message TEXT,
      reviewed SMALLINT DEFAULT 0, created_at TIMESTAMP DEFAULT now()
    );
    INSERT INTO feedback (author, message, reviewed) VALUES
      ('alice', 'Love the new portal!', 1),
      ('bob', 'Could we get dark mode?', 1);
    CREATE TABLE app_secrets (id SERIAL PRIMARY KEY, name VARCHAR(64), flag VARCHAR(128));
    CREATE TABLE vault (id SERIAL PRIMARY KEY, secret VARCHAR(64));
  `);
  await db.query(
    `INSERT INTO invoices (user_id, customer, amount, notes) VALUES
      (1, 'Instant HQ (CONFIDENTIAL)', '$250000', $1),
      (2, 'Alice Jones', '$29',  'Starter license renewal.'),
      (3, 'Bob Smith',   '$99',  'Pro license.'),
      (2, 'Alice Jones', '$149', 'Support pack.')`,
    [`Internal only. Flag: ${flag("W4")}`],
  );
  await db.query(`INSERT INTO app_secrets (name, flag) VALUES ('union_extraction', $1)`, [flag("W7")]);
  await db.query(`INSERT INTO vault (secret) VALUES ($1)`, [flag("W3")]);

  // Read-only role for the deliberately injectable queries.
  await db.exec(`
    CREATE ROLE lab_ro NOLOGIN;
    GRANT USAGE ON SCHEMA public TO lab_ro;
    GRANT SELECT ON users, products, invoices, app_secrets, vault TO lab_ro;
    REVOKE EXECUTE ON FUNCTION pg_sleep(double precision) FROM PUBLIC;
    REVOKE EXECUTE ON FUNCTION pg_sleep_for(interval) FROM PUBLIC;
    REVOKE EXECUTE ON FUNCTION pg_sleep_until(timestamp with time zone) FROM PUBLIC;
  `);
}

export function getDb() {
  if (!ready) {
    ready = (async () => {
      const db = new PGlite();
      await seed(db);
      return db;
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

/** Safe, parameterised query (platform plumbing, not part of any challenge). */
export async function q(sql, params = []) {
  const db = await getDb();
  return (await db.query(sql, params)).rows;
}

/**
 * The deliberately injectable path. Runs ONE statement as lab_ro and always
 * rolls back. Returns { rows } or { error } (error message text only).
 */
export async function vulnQuery(sql) {
  const db = await getDb();
  return db.transaction(async (tx) => {
    let out;
    try {
      await tx.query("SET LOCAL ROLE lab_ro");
      await tx.query("SET LOCAL statement_timeout = '3s'");
      const res = await tx.query(sql);
      out = { rows: (res.rows ?? []).slice(0, 200) };
    } catch (e) {
      out = { error: String(e?.message ?? e).slice(0, 500) };
    }
    await tx.rollback();
    return out;
  });
}
