// Loads .env.local / .env for CLI scripts (Next.js does this itself for the app).
import { existsSync } from "node:fs";
import { resolve } from "node:path";

for (const f of [".env.local", ".env"]) {
  const p = resolve(process.cwd(), f);
  if (existsSync(p)) process.loadEnvFile(p);
}
