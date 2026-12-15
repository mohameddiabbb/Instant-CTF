# Instant-CTF platform (Next.js, deploys to Vercel)

The student and instructor web platform: login, challenges, flag submission,
scoreboard, profiles and the admin dashboard. It replaces the CTFd scoreboard
of the original project. The vulnerable labs are **not** part of this app; they
run in Docker elsewhere (see `../challenges` and `../deployment`).

## Local development

```bash
cp .env.example .env.local        # uses an embedded Postgres in ./.data, no account needed
npm install
npm run db:setup -- --target http://localhost:8080   # migrate + load the 17 challenges + first admin
npm run dev                        # http://localhost:3000
```

`db:setup` prints the first admin password once (or uses `ADMIN_PASSWORD`).
Stop the dev server before running `db:*` scripts against the embedded database.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Unit and integration tests (in-memory Postgres) |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm run db:generate` | Create a SQL migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations in `../database/migrations` to `DATABASE_URL` |
| `npm run db:seed` | Load `../challenges/catalog/challenges.json` (idempotent) |
| `npm run students -- file.csv` | Create student accounts from `name,email,password` |

## Layout

```
src/app/            pages (frontend) and route handlers
src/app/actions/    Server Actions: auth, play (flags, hints, labs), admin
src/server/         backend logic: sessions, passwords, flags, scoring, rate limits, lab adapter
src/db/             Drizzle schema and connection
scripts/            migrate, seed, student import
tests/              Vitest tests
```

See `../DEPLOYMENT.md` to deploy and `../docs/ARCHITECTURE.md` for the design.
