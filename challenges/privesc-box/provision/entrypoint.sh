#!/usr/bin/env bash
# Start the realistic background services, then hold the container open.
#  - cron: drives ROOT PATH B (the backup job)
#  - sshd: a realistic listening service for network enumeration (password
#          auth is OFF, so it is not a shortcut into the box)
set -e

service cron start

# sshd needs host keys
ssh-keygen -A >/dev/null 2>&1 || true
mkdir -p /var/run/sshd

# SSH is a realistic listening service only — NOT an intended way in.
# Password auth off and root login off so nobody SSHes straight to a shell;
# the only foothold is the web app's RCE (student lands as www-data).
{
  echo "PasswordAuthentication no"
  echo "PermitRootLogin no"
  echo "ChallengeResponseAuthentication no"
} >> /etc/ssh/sshd_config

echo "============================================================"
echo "  Instant Academy CTF — privilege-escalation box is UP"
echo "  (deliberately vulnerable training target — do not expose)"
echo "============================================================"

# run sshd in the foreground so the container stays alive
/usr/sbin/sshd -D
