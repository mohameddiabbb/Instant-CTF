# Challenges (Docker labs)

These folders are copied unchanged from the original project. They are the
deliberately vulnerable targets students attack, and they run on a Docker host
in an isolated lab network, never on Vercel.

| Folder | Contents |
|---|---|
| `web-app/` | Instant Portal: PHP 8 + Apache + MariaDB, internal service, admin bot, flag files. Standalone compose for testing. |
| `privesc-box/` | Ubuntu 22.04 box. `docker-compose.full.yml` builds the full event box (portal + privilege escalation) from this folder's parent, so keep `web-app/` beside it. |
| `legacy/flask_v1/` | Superseded first version of the portal (Python/Flask), kept for reference only. |
| `catalog/challenges.json` | **Instructor only.** Challenge list with flags, points, difficulty and admin notes. Seeds the platform. Git-ignored. |

Instructor material (answer keys, walkthroughs, guides) sits next to each lab
and is git-ignored. See `deployment/lab-server/README.md` to run the labs.
