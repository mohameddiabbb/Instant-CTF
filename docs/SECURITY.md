# Security model

## Two zones

| Zone | Where | Expected security |
|---|---|---|
| Platform (`platform/`) | Vercel, public internet | Hardened. Students must not be able to read flags, other students' data or admin functions. |
| Labs (`challenges/`) | Docker, isolated lab network | Deliberately vulnerable. Students are meant to get code execution and root. |

Nothing from the labs is imported into the platform, and the platform never
executes lab code. The only connection is an outbound HTTP health check (and
the optional orchestrator API) configured by admins.

## Controls in the platform

- **Passwords**: bcrypt, cost 12. Login does a dummy hash for unknown users so
  timing does not reveal valid names. Generated passwords use a CSPRNG.
- **Sessions**: 256-bit random token in an `HttpOnly`, `SameSite=Lax`, `Secure`
  cookie with the `__Host-` prefix in production. The database stores only its
  SHA-256. Sessions are revoked on password change, password reset, role change
  and ban. Banned users are rejected on every request.
- **Authorization**: every admin page and every admin action calls
  `requireAdmin()` on the server (layouts alone are not trusted). Non-admins
  get a 404. Students only ever receive whitelisted challenge columns: never
  flags, fingerprints, hidden challenges or instructor notes.
- **Flags**: validated server-side only, stored as SHA-256 fingerprints,
  compared in constant time, never echoed back; correct submissions are not
  stored in plaintext. Admin pages show a masked preview only.
- **Rate limiting** (Postgres-backed, shared by all serverless instances):
  login 10 per username and 30 per IP per 15 min; flag attempts per user per
  minute (default 10, as CTFd); registration 5 per IP per hour; lab start/reset
  5 per 10 min; password change 10 per 15 min.
- **CSRF**: Server Actions only accept same-origin requests (Next.js check plus
  an explicit Origin/Host check in `runAction`); cookies are `SameSite=Lax`;
  GET routes have no side effects. Verified: a replayed login action from a
  foreign Origin is rejected.
- **Input validation**: zod schemas on every action; length limits everywhere;
  open-redirect-safe `next` parameter; parameterised SQL only (Drizzle).
- **Output**: React escaping; challenge text rendered as plain text with
  http(s) links only; CSV exports neutralise spreadsheet formulas.
- **Headers**: CSP, `frame-ancestors 'none'`, X-Frame-Options DENY, nosniff,
  strict Referrer-Policy, Permissions-Policy, HSTS (production), no
  `X-Powered-By`, `robots: noindex`.
- **Errors**: actions return generic messages; details go to server logs only.
- **Secrets**: only in environment variables; `.env*`, flags, instructor
  guides and student lists are git-ignored; exports never include password
  hashes or flag fingerprints.
- **Audit log**: admin actions, registrations and failed logins.

## Known limits

- CSP allows inline scripts (needed by Next.js without nonces). All rendered
  content is escaped, so this is defence in depth, not the primary control.
- Flags are shared by all students (as in the original event). Per-student
  flags would need the lab to generate them; see `scoreboard/ctfd/SCOREBOARD_GUIDE.md` section 6.
- The lab health probe and orchestrator URL are admin-controlled outbound
  requests; only admins can set them.
