# Migration notes (original project → Instant-CTF)

Source: the original `web_pentest_CTF` project folder (read only, not modified).

| Original | New location | Change |
|---|---|---|
| `web-app/` | `challenges/web-app/` | Copied unchanged, except `_flask_v1/` moved to `challenges/legacy/flask_v1/` and `__pycache__` removed. |
| `privesc-box/` | `challenges/privesc-box/` | Unchanged. Full build still uses the parent folder as context. |
| `scoreboard/` (CTFd) | `scoreboard/ctfd/` | Unchanged, without the real student lists (`students.csv`, `students.example.csv`, `student_logins.csv`). Replaced by `platform/`. |
| `scoreboard/challenges.json` | `challenges/catalog/challenges.json` | Same challenges, flags, points and wording; added `difficulty`, `instructor_notes` and `sort` for the platform. |
| `CHALLENGE_MAP.md` | `docs/instructor/CHALLENGE_MAP.md` | Unchanged (instructor only). |
| `README.md` | `docs/ORIGINAL_README.md` | Unchanged. |
| `.gitignore`, `.gitattributes` | root | `.gitattributes` unchanged; `.gitignore` rewritten for the new layout with the same exclusions. |
| `.git/` | not copied | Start a new private repository for the new project. |

Preserved exactly: all 17 challenge identifiers (W1–W14, N3, FOOTHOLD, ROOT),
names, categories, points (3,000 total), descriptions, flags, the "no hints"
rule, case-sensitive matching, static scoring and the private-registration model.
