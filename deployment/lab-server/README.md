# Lab server (Docker host for the challenges)

The challenges themselves are the original, deliberately vulnerable Docker
environments. They are unchanged and live in `challenges/`. Vercel never runs
them; run them on a Linux machine with Docker on an **isolated lab network**.

| Lab | Folder | Ports |
|-----|--------|-------|
| Full event box (Instant Portal + privilege escalation) | `challenges/privesc-box` (`docker-compose.full.yml`) | 8080 (web), 2222 (ssh) |
| Web portal only (development/testing) | `challenges/web-app` | 8080 |
| Privilege-escalation box only (testing) | `challenges/privesc-box` (`docker-compose.yml`) | 2222 |
| Original CTFd scoreboard (optional, replaced by the platform) | `scoreboard/ctfd` | 8000 |

## Start the event box

```bash
cd challenges/privesc-box
docker compose -f docker-compose.full.yml up -d --build
```

The build context is the `challenges/` folder, so `web-app/` and
`privesc-box/` must stay side by side, exactly as in the original project.

## Tell the platform where it is

Either seed with the address (`npm run db:seed -- --target http://10.10.0.5:8080`)
or set it later in **Admin > Labs**. If Vercel cannot reach the lab network
(the usual case for a private LAN), clear the **Health check path** so the
platform does not show the lab as offline.

## Reset between rounds

```bash
bash challenges/privesc-box/reset.sh
```

## Requirements

- Linux with Docker Engine and the Compose plugin
- About 2 GB RAM per event box
- Students need network access to port 8080 (and 2222 for realism)
- No outbound internet needed by the box
