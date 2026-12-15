#!/bin/bash
set -e
# Internal-only admin service (SSRF target W12 / network flag N3): localhost only.
php -S 127.0.0.1:9000 /opt/internal/internal_service.php >/var/log/internal.log 2>&1 &
# Stored-XSS admin bot (W9): reviews new feedback as the admin.
php /opt/bot/admin_bot.php >/var/log/bot.log 2>&1 &
# Foreground: Apache + mod_php serving the portal.
exec apache2-foreground
