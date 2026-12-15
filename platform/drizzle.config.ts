import { defineConfig } from "drizzle-kit";

// Used only to *generate* SQL migrations from src/db/schema.ts.
// Applying them is done by scripts/migrate.ts (works for hosted Postgres and PGlite).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "../database/migrations",
  strict: true,
});
