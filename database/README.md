# Database

Postgres (hosted: Neon, Supabase, RDS ...; local development: embedded PGlite).
The schema is defined in `platform/src/db/schema.ts` (Drizzle ORM) and the SQL
migrations generated from it live in `migrations/`.

| Table | Purpose |
|---|---|
| `users` | Students and admins. `password_hash` is bcrypt (cost 12). `role`, `banned`, `hidden`, `must_change_password`. |
| `sessions` | Login sessions. Only the SHA-256 of the session token is stored. 7-day expiry. |
| `challenges` | Identifier (W1 ... ROOT), name, category, difficulty, points, description, visibility, lab, admin-only notes. |
| `flags` | Accepted flags per challenge, as SHA-256 fingerprints plus a short masked preview. Several per challenge allowed. |
| `hints`, `hint_unlocks` | Optional hints with point costs (none by default, as in the original event). |
| `submissions` | Every attempt: correct or not, IP, time. Text is kept for wrong attempts only. |
| `solves` | One row per (student, challenge); unique, so double submits are harmless. |
| `environments` | Labs (Docker machines hosted elsewhere): URL, health path, kind. |
| `lab_instances` | Per-student labs started through the orchestrator. |
| `settings` | Event name, start/end, freeze, registration, scoreboard visibility, throttle. |
| `rate_limits` | Shared fixed-window counters for login, submissions, labs. |
| `audit_log` | Admin actions, sign-ups and failed logins. |

Apply migrations: `cd platform && npm run db:migrate`.
Load challenges: `npm run db:seed` (reads `challenges/catalog/challenges.json`).
