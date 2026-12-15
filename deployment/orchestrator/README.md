# Lab orchestrator (optional)

The Vercel platform cannot run Docker. By default every student attacks **one
shared event box** at a fixed address (how the original event ran). If you want
**one box per student**, run this small service on the Docker host.

## How it fits

```
 Student browser ──HTTPS──▶ Vercel (Instant-CTF platform)
        │                         │  POST /v1/instances (Bearer token)
        │                         ▼
        │                 orchestrator.mjs on the lab host ──▶ docker run instant-ctf/ctf-box
        └──── lab network / VPN ────▶ http://LAB_HOST:20xxx  (the student's own box)
```

## Run it

```bash
# On the lab host, build the event box image once:
cd challenges/privesc-box
docker compose -f docker-compose.full.yml build      # tags instant-ctf/ctf-box:latest

# Start the orchestrator
export ORCHESTRATOR_TOKEN="$(openssl rand -hex 32)"
export PUBLIC_HOST=10.10.0.5            # address students use to reach the lab host
node deployment/orchestrator/orchestrator.mjs
```

Put it behind HTTPS (for example Caddy: `reverse_proxy localhost:7070`) and
firewall it so only Vercel can reach it. Then in Vercel set `ORCHESTRATOR_URL`
(the HTTPS URL) and `ORCHESTRATOR_TOKEN`, and in **Admin > Labs** change the
lab's kind to "One lab per student" with template `ctf-box`.

Students then get **Start my lab** / **Stop / reset lab** buttons on challenge
pages. Labs stop after `LAB_TTL_MINUTES` (default 4 hours).

## Safety

- The labs give remote code execution by design. Lab ports must only be
  reachable from the lab network or VPN, never from the internet.
- Each lab is limited to 1 CPU, 1 GB RAM and 512 processes.
- The orchestrator only runs images listed in `TEMPLATES`; it never takes an
  image name from the request.
