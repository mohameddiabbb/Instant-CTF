#!/usr/bin/env bash
# =============================================================================
#  Clean reset between CTF heats / runs — FULL EVENT BOX.
#  Rebuilds the image from scratch so ALL runtime mutations are wiped:
#    - student PHP web shells / files dropped in /var/www/html/uploads
#    - Path P2 appends to /opt/backup/backup.sh at runtime
#    - SUID binaries students drop in /tmp, DB rows, feedback, etc.
#  A rebuild (not a restart) is the only reliable way to return to clean state.
#
#  Usage:   bash reset.sh
# =============================================================================
set -e
cd "$(dirname "$0")"

COMPOSE="docker-compose.full.yml"      # the event box (web app + privesc)

echo "[*] Tearing down any running box ..."
docker compose -f "$COMPOSE" down -v 2>/dev/null \
  || docker rm -f instant-ctf-box 2>/dev/null || true

echo "[*] Rebuilding clean image ..."
docker compose -f "$COMPOSE" build --no-cache

echo "[*] Starting fresh box ..."
docker compose -f "$COMPOSE" up -d

echo "[*] Waiting for web + DB ..."
for i in $(seq 1 40); do
  code=$(docker exec instant-ctf-box curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1/ 2>/dev/null || true)
  [ "$code" = "200" ] && { echo "    portal up (HTTP 200)"; break; }
  sleep 2
done

echo "[*] Verifying privesc paths ..."
sed 's/instant-privesc-box/instant-ctf-box/' test/verify.sh | bash

echo "[*] Reset complete — event box is clean and ready for the next run."
echo "    Portal: http://localhost:8080"
