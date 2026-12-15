#!/usr/bin/env bash
# =============================================================================
#  Full event box entrypoint: start MariaDB, the web app (Apache+PHP), the
#  internal SSRF target and admin bot, plus cron (P2) and sshd (realism).
#  ⚠️ Deliberately vulnerable training target.
# =============================================================================
set -e

echo "============================================================"
echo "  Instant Academy CTF — FULL event box starting"
echo "  (deliberately vulnerable training target — do not expose)"
echo "============================================================"

# --- cron (drives root path P2) ----------------------------------------------
service cron start

# --- sshd (realistic service for network enumeration; NOT a way in) ----------
ssh-keygen -A >/dev/null 2>&1 || true
mkdir -p /var/run/sshd
grep -q '^PasswordAuthentication no' /etc/ssh/sshd_config || {
  echo "PasswordAuthentication no"
  echo "PermitRootLogin no"
  echo "ChallengeResponseAuthentication no"
} >> /etc/ssh/sshd_config
/usr/sbin/sshd

# --- MariaDB -----------------------------------------------------------------
mkdir -p /var/run/mysqld
chown -R mysql:mysql /var/lib/mysql /var/run/mysqld
if [ ! -d /var/lib/mysql/mysql ]; then
  echo "[*] initialising MariaDB data dir ..."
  mariadb-install-db --user=mysql --datadir=/var/lib/mysql --auth-root-authentication-method=normal >/dev/null 2>&1
fi
echo "[*] starting MariaDB ..."
mysqld_safe --datadir=/var/lib/mysql >/var/log/mariadb.log 2>&1 &
for i in $(seq 1 60); do
  mysqladmin ping >/dev/null 2>&1 && break
  sleep 1
done

echo "[*] creating DB user + loading schema ..."
mysql -u root <<'SQL'
CREATE DATABASE IF NOT EXISTS instant_portal CHARACTER SET utf8mb4;
CREATE USER IF NOT EXISTS 'webadmin'@'localhost'  IDENTIFIED BY 'SpeedForce_2026!';
CREATE USER IF NOT EXISTS 'webadmin'@'127.0.0.1'  IDENTIFIED BY 'SpeedForce_2026!';
GRANT ALL PRIVILEGES ON instant_portal.* TO 'webadmin'@'localhost';
GRANT ALL PRIVILEGES ON instant_portal.* TO 'webadmin'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL
mysql -u root instant_portal < /opt/sql/schema.sql   # re-runnable seed

# --- internal SSRF target (localhost only, W12/N3) ---------------------------
php -S 127.0.0.1:9000 /opt/internal/internal_service.php >/var/log/internal.log 2>&1 &

# --- stored-XSS admin bot (W9) -----------------------------------------------
DB_HOST=127.0.0.1 DB_NAME=instant_portal DB_USER=webadmin DB_PASS='SpeedForce_2026!' \
  PORTAL_BASE=http://127.0.0.1 php /opt/bot/admin_bot.php >/var/log/bot.log 2>&1 &

# --- web server in the foreground (keeps the container alive) ----------------
echo "[*] starting Apache ..."
. /etc/apache2/envvars 2>/dev/null || true
rm -f /var/run/apache2/apache2.pid 2>/dev/null || true
exec apachectl -D FOREGROUND
