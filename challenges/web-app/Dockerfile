# Instant Portal — DELIBERATELY VULNERABLE training app (Instant Academy CTF).
# NOT FOR PRODUCTION. Standalone image for testing the web app on its own.
# (For the full event, these same files fold into the privilege-escalation box
#  per INSTALL_FOR_PRIVESC.md — "Option 1".)
FROM php:8.2-apache

RUN docker-php-ext-install mysqli >/dev/null

# App code -> webroot, served by Apache as www-data.
COPY src/ /var/www/html/

# Flag files + foothold flag live OUTSIDE the webroot (need RCE/traversal,
# not a plain HTTP GET).
COPY deploy/user.txt       /var/www/user.txt
COPY deploy/flag_w13.txt   /var/www/flag_w13.txt
COPY deploy/flag_w14.txt   /var/www/flag_w14.txt
COPY deploy/private/       /var/www/private/

COPY internal/ /opt/internal/
COPY bot/      /opt/bot/
COPY entrypoint.sh /entrypoint.sh

RUN chmod +x /entrypoint.sh \
 && mkdir -p /var/www/html/uploads \
 && chown -R www-data:www-data /var/www/html/uploads \
 && chmod 0644 /var/www/user.txt /var/www/flag_w13.txt /var/www/flag_w14.txt /var/www/private/flag_lfi.txt

EXPOSE 80
CMD ["/entrypoint.sh"]
