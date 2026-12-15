# Deploying Instant-CTF

Three pieces, deployed separately:

1. **Database**: hosted Postgres (Neon recommended; Supabase, AWS RDS or any Postgres 14+ also work).
2. **Platform**: the `platform/` Next.js app on Vercel.
3. **Labs**: the Docker challenge machines on your own Linux host in the lab network.

The platform works without the labs (students can still read challenges and
submit flags), so you can deploy and test it first.

---

## 1. Database (Neon)

1. Create a Neon project. Pick the region closest to your Vercel region
   (`platform/vercel.json` uses `fra1` / Frankfurt; use `aws-eu-central-1`, or
   change both).
2. Copy two connection strings from the Neon dashboard:
   - the **pooled** one (host contains `-pooler`) for Vercel, and
   - either one for running migrations from your computer.
   Both end with `?sslmode=require`.

You can also add Neon from the Vercel Marketplace (Storage tab); it then sets
`DATABASE_URL` for you.

## 2. Create the schema and load the challenges (from your computer)

```bash
cd platform
npm ci
# PowerShell: $env:DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require"
export DATABASE_URL='postgresql://USER:PASSWORD@HOST/DB?sslmode=require'
export ADMIN_USERNAME=admin
export ADMIN_PASSWORD='a-long-unique-password'     # or leave unset to get one printed
npm run db:setup -- --target http://LAB-HOST:8080
```

This applies `database/migrations`, loads the 17 challenges from
`challenges/catalog/challenges.json` (flags are stored as SHA-256 fingerprints
only) and creates the first admin. It is safe to run again after editing the
catalog; existing solves are kept.

Never run the seed on Vercel: the catalog holds the plaintext flags and is not
part of the deployed app.

## 3. Vercel project

1. Push this repository to a **private** GitHub/GitLab repository.
2. In Vercel: **Add New > Project**, import the repository.
3. **Root Directory: `platform`**. Framework preset: Next.js (auto-detected).
   Build command `npm run build`, install command `npm ci` (from `vercel.json`).
   Node.js 20 or newer.
4. **Environment Variables** (Production and Preview):

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | Neon **pooled** connection string |
   | `DATABASE_POOL_MAX` | `3` (optional) |
   | `ORCHESTRATOR_URL` | only for per-student labs |
   | `ORCHESTRATOR_TOKEN` | only for per-student labs |

   Use a separate Neon branch/database for Preview deployments so previews never touch event data.
5. Deploy. Check `https://YOUR-APP.vercel.app/api/health` returns `{"ok":true,"db":"up"}`.
6. Log in as the admin, change the password if one was generated, then:
   - **Admin > Labs**: set the lab URL students should attack.
   - **Admin > Students**: bulk-import students (`name,email,password`; blank
     passwords are generated and shown once with a CSV download).
   - **Admin > Settings**: start/end time, optional scoreboard freeze, announcement.

The platform refuses the embedded development database (`pglite:`) on Vercel,
so a missing `DATABASE_URL` fails loudly instead of losing data.

## 4. Labs (Docker host)

See [deployment/lab-server/README.md](deployment/lab-server/README.md).
Short version, on a Linux host in the lab network:

```bash
cd challenges/privesc-box
docker compose -f docker-compose.full.yml up -d --build
```

Students reach it at `http://LAB-HOST:8080` over the lab LAN or a VPN. Do not
expose it to the internet: it is designed to be compromised.

If Vercel cannot reach the lab (private network), clear **Health check path**
in Admin > Labs so the lab is not shown as offline.

### Optional: one lab per student

Run [deployment/orchestrator](deployment/orchestrator/README.md) on the lab
host, set `ORCHESTRATOR_URL` and `ORCHESTRATOR_TOKEN` in Vercel, and switch the
lab's kind to "One lab per student".

## Event-day checklist

- [ ] `/api/health` is OK; admin password changed.
- [ ] All 17 challenges visible, each with one flag (Admin > Challenges shows "none" in red otherwise).
- [ ] Lab URL set and reachable from a student machine.
- [ ] Student accounts imported and login slips printed.
- [ ] Start/end time set; scoreboard on the projector (`/scoreboard`).
- [ ] After the event: Admin > Overview > Export scoreboard / submissions / backup.

## Updating

- Code: push to the repository; Vercel redeploys.
- Schema: edit `platform/src/db/schema.ts`, run `npm run db:generate`, commit the
  new file in `database/migrations`, then `npm run db:migrate` against production
  **before** the new code goes live.
- Challenges: edit `challenges/catalog/challenges.json` and run `npm run db:seed`,
  or use Admin > Challenges.

## Secrets

Nothing secret is committed: `.env*` files, the catalog with flags, instructor
guides and student lists are git-ignored. Set secrets only in Vercel's
Environment Variables. Rotate the Neon password and `ORCHESTRATOR_TOKEN` after each event if
they were shared with helpers.
