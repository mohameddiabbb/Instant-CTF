# Instant-CTF

Web penetration testing and Linux privilege escalation CTF for Instant Academy.

> **Deliberately vulnerable.** The target gives anyone who reaches it code
> execution. Run it only on an isolated lab network, never on a public server.
>
> **Keep this repository private.** It contains flags. Instructor guides,
> answer keys and student accounts are kept out of Git and shared separately.

## Components

| Folder | What it is | Port |
|---|---|---|
| `web-app/` | Vulnerable PHP portal with MariaDB | 8080 |
| `privesc-box/` | Ubuntu box for root escalation; its full build includes the portal | 8080, 2222 |
| `scoreboard/` | CTFd with MariaDB and Redis | 8000 |

## Run on a lab server

Needs Linux with Docker and the Docker Compose plugin. Allow ports 8080 and
8000 from the lab network only.

### 1. Start the target

```bash
cd privesc-box
docker compose -f docker-compose.full.yml up -d --build
```

The portal opens at `http://<server-ip>:8080`.

### 2. Start the scoreboard

```bash
cd ../scoreboard
cp .env.example .env      # set CTFD_ADMIN_PASSWORD and CTFD_SECRET_KEY
docker compose up -d
docker compose run --rm -e CTF_TARGET=http://<server-ip>:8080 loader
```

The scoreboard opens at `http://<server-ip>:8000`.

### 3. Create student accounts

```bash
cp students.template.csv students.csv      # add names; blank passwords are generated
docker compose run --rm loader create_students.py students.csv
```

Logins are written to `student_logins.csv`. Both files are ignored by Git.

### Reset the target between rounds

```bash
cd ../privesc-box
docker compose -f docker-compose.full.yml down -v
docker compose -f docker-compose.full.yml build --no-cache
docker compose -f docker-compose.full.yml up -d
```

### Stop

Run `docker compose down` in `scoreboard/` to stop it and keep the scores.
Adding `-v` erases scores, users and challenges.
