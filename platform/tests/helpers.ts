import { resolve } from "node:path";
import { createDb, setDbForTests, type Db } from "@/db/client";

/** Fresh in-memory Postgres (PGlite) with all migrations applied. */
export async function freshDb(): Promise<Db> {
  const { db } = await createDb("memory://");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await migrate(db as never, { migrationsFolder: resolve(__dirname, "../../database/migrations") });
  setDbForTests(db);
  return db;
}
