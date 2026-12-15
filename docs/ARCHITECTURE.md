# Architecture

```
                        ┌──────────────────────── Vercel ────────────────────────┐
 Students / admins ───▶ │ Next.js 16 (platform/)                                 │
   (HTTPS)              │  pages (React Server Components) + Server Actions       │
                        │  src/server: sessions, bcrypt, flags, scoring, limits  │
                        │  src/server/infra/adapter.ts  ──── lab adapter ────┐   │
                        └──────────────┬──────────────────────────────────────┼───┘
                                       │ TLS (pooled)                          │ health probe / orchestrator API
                                       ▼                                       ▼
                               Hosted Postgres (Neon)                 Lab host (Docker, lab LAN)
                               users, sessions, challenges,           challenges/privesc-box full box:
                               flags (hashed), submissions,           PHP portal :8080, MariaDB, internal
                               solves, settings, rate limits,         svc, admin bot, sshd, privesc paths
                               audit log, labs                         (+ optional orchestrator.mjs)
 Students ─── lab network / VPN ──────────────────────────────────────────▶ attack the lab directly
```

## Why the PHP portal was not ported to Next.js

In the original project there are two kinds of web application:

1. **The CTF platform**: CTFd, the scoreboard where students log in and submit flags.
2. **The Instant Portal**: the PHP app students *attack*. Its SQL injection,
   XSS, IDOR, JWT, upload and command-injection bugs are the challenges.

Rewriting the portal as a Vercel app would either remove the vulnerabilities
(breaking the challenges) or put remote-code-execution bugs on the public
platform. So the platform (1) was rebuilt as a secure Next.js app, and the
portal (2) stays exactly as it was, in Docker, reached through the lab
adapter. Everything CTFd did for the event is reimplemented:

| CTFd feature used by the event | Platform |
|---|---|
| Private registration, admin-created accounts | Admin > Students (single + bulk CSV), optional open registration |
| Challenge list by category, descriptions with target URL | `/challenges`, `{target}` replaced by the lab URL |
| Static flags, case sensitive, several per challenge | `flags` table (SHA-256), case option, multiple flags |
| Static scoring, unlimited attempts | Same; attempts throttled (10 wrong/min default, configurable) |
| Optional hints with cost | Hints + unlocks, cost subtracted from score |
| Scoreboard, ranking, tie-break by time | `/scoreboard`, same tie-break |
| Start/end time, freeze | Admin > Settings |
| Submissions feed | Admin > Submissions (+ per-student view) |
| Hidden/banned users | Same flags on users |
| Backup/export | CSV scoreboard, CSV submissions, JSON backup |
| `load_challenges.py` / `create_students.py` | `npm run db:seed` / `npm run students` |

## Request flow for a flag

1. The form posts a Server Action (`app/actions/play.ts`).
2. `runAction` checks Origin = Host (CSRF), then `requireUser()` loads the
   session from the hashed cookie token.
3. `submitFlag` (`server/challenges.ts`) checks the event window, that the
   challenge is visible, not already solved, and the per-user rate limit.
4. The input is hashed and compared in constant time with every stored
   fingerprint. The attempt is logged (text kept only if wrong).
5. A correct answer inserts into `solves` (unique per student and challenge).

## Labs and the adapter

`environments` rows describe labs. Kinds:

- `static`: one shared lab URL (the original setup). Optional HTTP health probe
  (3.5 s timeout, cached 30 s). Empty health path = no probe.
- `orchestrated`: per-student labs via `deployment/orchestrator` (Bearer token
  API). Students get Start/Reset buttons; instances are stored in `lab_instances`.
- `none`.

Any failure is reported as offline; nothing else on the platform depends on it.

## Local vs production database

`DATABASE_URL=pglite:./.data/pglite` runs an embedded Postgres for development
and tests. Any other URL uses `node-postgres` with TLS and a small pool. The
embedded mode is refused when running on Vercel.
