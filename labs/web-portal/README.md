# Instant Portal — Vercel web lab

**Deliberately vulnerable training application** for the Instant Academy CTF.
For supervised security education only. It is a separate Vercel project,
completely independent from the platform in `platform/`.

It is a Node.js port of the PHP portal in `challenges/web-app/src`, limited to
the web-application challenges. The code-execution and server-side-request
challenges stay in the Docker lab only and are not part of this deployment.

## Isolation design

- Its own Vercel project and its own `*.vercel.app` origin (no shared cookies
  with the platform).
- The database is an in-memory Postgres (PGlite, WebAssembly) inside the
  function, seeded with dummy data on every cold start. There is no database
  URL, no credential and no network path to the platform database.
- Every query that touches student input runs one statement, as a read-only
  role, inside a transaction that is always rolled back.
- No real file system access and no outbound HTTP requests from lab code.
- Flags come only from environment variables (`FLAG_W1` ... `FLAG_W11`, see
  `.env.example`); none are in this repository.
- State (feedback, request catcher) is per instance and resets on cold start.

## Deploy (Vercel Hobby / free)

1. Vercel -> Add New -> Project -> import this repository.
2. Root Directory: `labs/web-portal`. Framework Preset: Other.
3. Environment Variables: `FLAG_W1` ... `FLAG_W11` (values from the private
   catalog `challenges/catalog/challenges.json`).
4. Deploy, then in the platform: Admin -> Labs -> add a *static* lab with the
   deployment's production URL and attach the matching challenges to it.

## Run locally

```bash
npm install
npm run dev     # http://127.0.0.1:3200
```
