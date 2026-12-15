# Instant-CTF

Capture-the-flag platform for Instant Academy: web penetration testing and
Linux privilege escalation. This is the Vercel-ready rebuild of the original
`web_pentest_CTF` project (which is left untouched).

> **Two very different parts.**
> The **platform** (`platform/`) is a secure Next.js app that runs on Vercel.
> The **labs** (`challenges/`) are deliberately vulnerable Docker machines that
> give students code execution. They never run on Vercel; run them only on an
> isolated lab network.
>
> **Keep this repository private.** The Docker builds contain the flags, and
> instructor guides sit next to them (they are git-ignored, see `.gitignore`).

## What's where

| Folder | What it is |
|---|---|
| `platform/` | **Frontend + backend.** Next.js 16 / TypeScript / Tailwind. Login, dashboard, challenges, flag submission, scoreboard, profiles, admin (students, challenges, submissions, labs, settings, audit, exports). Vercel root directory. |
| `database/` | SQL migrations (Postgres) and notes on the data model. |
| `challenges/` | The original labs, unchanged: `web-app/` (vulnerable PHP Instant Portal + MariaDB), `privesc-box/` (Ubuntu box, full event build), `legacy/flask_v1` (superseded first version), and `catalog/challenges.json` (instructor-only list of challenges and flags used to seed the platform). |
| `scoreboard/` | The original CTFd scoreboard, kept as a fallback. The platform replaces it. |
| `deployment/` | Running the labs on a Docker host, and the optional per-student lab orchestrator. |
| `docs/` | Architecture, security model, migration notes. `docs/instructor/` holds the private challenge map and inventory. |

## Quick start (local)

```bash
cd platform
cp .env.example .env.local
npm install
npm run db:setup -- --target http://localhost:8080
npm run dev
```

Open http://localhost:3000 and log in as `admin` with the password the setup
printed. To have something to attack locally, start the event box (needs Docker):

```bash
cd challenges/privesc-box
docker compose -f docker-compose.full.yml up -d --build    # portal on :8080
```

## Deploy

See [DEPLOYMENT.md](DEPLOYMENT.md): a hosted Postgres (for example Neon),
a Vercel project with root directory `platform`, three environment variables,
then `db:setup` once against the production database.

## Event at a glance

17 challenges, 3,000 points, three categories (Web, Network, Server), static
scoring, unlimited attempts with brute-force throttling, no hints by default,
flags in the form `INSTANT{...}`, case sensitive.
