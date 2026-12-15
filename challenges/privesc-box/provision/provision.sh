#!/usr/bin/env bash
# =============================================================================
#  INSTANT ACADEMY CTF — privilege-escalation box provisioning
# =============================================================================
#  ⚠️  Everything below is INTENTIONALLY INSECURE for training. Do not copy
#      these patterns into a real system.
#
#  Runs once at image build time.
#
#  MODEL (per CHALLENGE_MAP.md): the web app's RCE (file upload / command
#  injection) lands the student on this box as `www-data`. From www-data the
#  student grabs the foothold flag, then escalates DIRECTLY to root via one of
#  three intended paths of graded difficulty.
#
#      www-data  ──P1 sudo find (beginner)──────▶ root
#                ──P2 writable root cron (medium)▶ root
#                ──P3 cap_setuid python (hard)───▶ root
# =============================================================================
set -euo pipefail

FLAGS_DIR="/opt/ctf-provision/flags"

echo "[*] Provisioning Instant Academy privesc box ..."

# -----------------------------------------------------------------------------
# 0. Foothold user: www-data
#    The web app runs as www-data, so its RCE = a www-data shell here. Give it
#    a real shell and home so a popped shell behaves normally.
# -----------------------------------------------------------------------------
usermod -s /bin/bash -d /var/www www-data || true
mkdir -p /var/www
chown www-data:www-data /var/www

# A benign admin user, purely for a realistic /etc/passwd. No special powers,
# not part of any intended path.
useradd -m -s /bin/bash webadmin 2>/dev/null || true
echo 'webadmin:SpeedForce_2026!' | chpasswd

# -----------------------------------------------------------------------------
# 1. FOOTHOLD FLAG  (user.txt)  — OWNED BY THE WEB-APP THREAD.
#    Per the locked integration contract, the web app ships user.txt in its
#    files (Option 1: app code drops into /var/www/html, readable by www-data).
#    This box therefore does NOT place user.txt; it owns root.txt and the
#    www-data -> root escalation. See INTEGRATION.md.
#
#    NOTE raised to the web-app thread: a foothold-proof flag inside the webroot
#    can be fetched over HTTP without RCE. It should sit outside the served
#    path (e.g. /var/www/) or be blocked by the web server.
# -----------------------------------------------------------------------------

# Web app DB config — flavour / realism for the web-app integration (Option 1).
# NOT a privesc step in this model; left here so the app has somewhere to read
# its settings if it is installed into /var/www/html.
mkdir -p /var/www/html/includes
cat > /var/www/html/includes/db_config.php <<'PHP'
<?php
// Database connection settings for the Instant Academy portal.
$DB_HOST = "127.0.0.1";
$DB_NAME = "portal";
$DB_USER = "webadmin";
$DB_PASS = "SpeedForce_2026!";
?>
PHP
chmod 644 /var/www/html/includes/db_config.php

# -----------------------------------------------------------------------------
# 2. ROOT PATH P1 — sudo misconfiguration via GTFOBins   [BEGINNER, signposted]
#    www-data may run `find` as root with NOPASSWD (the obvious critical path).
#    Escalate:  sudo find . -exec /bin/bash \; -quit
# -----------------------------------------------------------------------------
cat > /etc/sudoers.d/10-wwwdata-find <<'SUDO'
# "So the web service can search log files as root," said the ticket.
# Classic GTFOBins foothold -> root.
www-data ALL=(root) NOPASSWD: /usr/bin/find
SUDO
chmod 440 /etc/sudoers.d/10-wwwdata-find

# -----------------------------------------------------------------------------
# 3. ROOT PATH P2 — world-writable script run by root cron   [MEDIUM]
#    /etc/cron.d entry runs /opt/backup/backup.sh as root every minute.
#    The script is world-writable AND executable, so www-data can inject into it.
# -----------------------------------------------------------------------------
mkdir -p /opt/backup /var/backups
cat > /opt/backup/backup.sh <<'BK'
#!/bin/bash
# Nightly portal backup (runs as root via cron).
# Ops left this world-writable "to make edits easier". Oops.
tar -czf /var/backups/portal-$(date +%F).tgz /var/www/html 2>/dev/null
BK
chmod 777 /opt/backup
chmod 777 /opt/backup/backup.sh   # writable + executable: www-data injects,
                                  # root's cron runs the result

cat > /etc/cron.d/portal-backup <<'CRON'
# m h dom mon dow user  command
* * * * * root /opt/backup/backup.sh
CRON
chmod 644 /etc/cron.d/portal-backup   # readable: students can SEE the job

# -----------------------------------------------------------------------------
# 4. ROOT PATH P3 — Linux capability cap_setuid on a python copy  [HARD]
#    Found with:  getcap -r / 2>/dev/null
#    Escalate:    /opt/tools/python3 -c 'import os;os.setuid(0);os.system("/bin/bash")'
# -----------------------------------------------------------------------------
mkdir -p /opt/tools
cp /usr/bin/python3 /opt/tools/python3
setcap cap_setuid+ep /opt/tools/python3
chmod 755 /opt/tools/python3

# -----------------------------------------------------------------------------
# 5. Root flag — the final objective. Only root can read it.
# -----------------------------------------------------------------------------
cp "${FLAGS_DIR}/root.txt" /root/root.txt
chown root:root /root/root.txt
chmod 600 /root/root.txt

# -----------------------------------------------------------------------------
# 6. Enumeration flavour / breadcrumbs toward the three paths
# -----------------------------------------------------------------------------
cat > /var/www/notes.txt <<'NOTE'
service TODO:
 - ops gave the web user sudo on `find` to grep logs (sudo -l)   <-- P1
 - the nightly backup under /opt keeps failing, must fix perms   <-- P2
 - moved some admin tooling to /opt/tools, check the caps on it  <-- P3
NOTE
chown www-data:www-data /var/www/notes.txt
chmod 644 /var/www/notes.txt

echo "[*] Provisioning complete."
