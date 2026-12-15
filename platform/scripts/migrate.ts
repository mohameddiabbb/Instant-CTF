import "./env";
import { resolve } from "node:path";
import { createDb, isEmbeddedUrl } from "../src/db/client";

const MIGRATIONS = resolve(__dirname, "../../database/migrations");

export async function migrateUrl(url: string) {
  const { db, close } = await createDb(url);
  try {
    if (isEmbeddedUrl(url)) {
      const { migrate } = await import("drizzle-orm/pglite/migrator");
      await migrate(db as never, { migrationsFolder: MIGRATIONS });
    } else {
      const { migrate } = await import("drizzle-orm/node-postgres/migrator");
      await migrate(db as never, { migrationsFolder: MIGRATIONS });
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
  migrateUrl(url)
    .then(() => console.log("Migrations applied."))
    .catch((e) => {
      console.error("Migration failed:", e instanceof Error ? e.message : e);
      process.exit(1);
    });
}
