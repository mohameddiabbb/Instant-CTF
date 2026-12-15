import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * Database connection.
 *
 * Production (Vercel): DATABASE_URL is a normal Postgres URL (Neon, Vercel
 * Postgres/Neon, Supabase, RDS ...). Use the provider's *pooled* URL.
 *
 * Local development only: DATABASE_URL=pglite:./.data/pglite runs an embedded
 * Postgres (PGlite) on disk, so no account or Docker is needed. It is refused
 * on Vercel and in production builds, because a serverless filesystem is not
 * persistent storage.
 */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

type Holder = { db?: Db; close?: () => Promise<void>; ready?: Promise<void> };
const g = globalThis as unknown as { __ictfDb?: Holder };

export function isEmbeddedUrl(url: string) {
  return url.startsWith("pglite:") || url === "memory://";
}

export async function createDb(url: string): Promise<{ db: Db; close: () => Promise<void> }> {
  if (isEmbeddedUrl(url)) {
    if (process.env.VERCEL || process.env.ICTF_FORBID_EMBEDDED_DB === "1") {
      throw new Error("Embedded PGlite is for local development only. Set DATABASE_URL to a hosted Postgres URL.");
    }
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const dataDir = url === "memory://" ? undefined : url.slice("pglite:".length);
    if (dataDir) {
      const { mkdirSync } = await import("node:fs");
      const { dirname } = await import("node:path");
      mkdirSync(dirname(dataDir), { recursive: true });
    }
    const client = new PGlite(dataDir);
    await client.waitReady;
    return { db: drizzle(client, { schema }) as unknown as Db, close: () => client.close() };
  }
  const { Pool } = await import("pg");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const local = /@(localhost|127\.0\.0\.1)(:|\/)/.test(url);
  const pool = new Pool({
    connectionString: url,
    // Serverless functions are short-lived: keep the pool tiny.
    max: Number(process.env.DATABASE_POOL_MAX ?? 3),
    idleTimeoutMillis: 10_000,
    ssl: local || /sslmode=disable/.test(url) ? undefined : { rejectUnauthorized: true },
  });
  return { db: drizzle(pool, { schema }) as unknown as Db, close: () => pool.end() };
}

export async function getDb(): Promise<Db> {
  const holder = (g.__ictfDb ??= {});
  if (holder.db) return holder.db;
  if (!holder.ready) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
    holder.ready = createDb(url).then(({ db, close }) => {
      holder.db = db;
      holder.close = close;
    });
    holder.ready.catch(() => {
      holder.ready = undefined;
    });
  }
  await holder.ready;
  return holder.db!;
}

/** Test helper: use an already-created database instead of DATABASE_URL. */
export function setDbForTests(db: Db) {
  (g.__ictfDb ??= {}).db = db;
}
