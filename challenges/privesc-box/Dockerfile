# =============================================================================
#  INSTANT ACADEMY CTF  —  PRIVILEGE-ESCALATION BOX
# =============================================================================
#  ⚠️  DELIBERATELY VULNERABLE TRAINING ENVIRONMENT  ⚠️
#
#  This image is built ON PURPOSE with insecure configurations so that
#  students can practice Linux privilege escalation in a controlled CTF.
#
#  DO NOT deploy this image on any production, internet-facing, or shared
#  host. Run it only inside the isolated CTF lab network. Destroy the
#  container after the event.
# =============================================================================

FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive

# --- Base tooling a student would expect to find on a small Linux server -----
# (these are normal packages; the vulnerabilities come from how we CONFIGURE
#  the box in provision.sh, not from the packages themselves)
RUN apt-get update && apt-get install -y --no-install-recommends \
        openssh-server \
        sudo \
        cron \
        python3 \
        libcap2-bin \
        vim-tiny \
        less \
        tar \
        curl \
        nano \
        iproute2 \
        procps \
        ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# --- Copy provisioning + flags -----------------------------------------------
COPY provision/ /opt/ctf-provision/
RUN chmod +x /opt/ctf-provision/provision.sh \
    && /opt/ctf-provision/provision.sh \
    && rm -rf /opt/ctf-provision

# SSH needs this dir to exist
RUN mkdir -p /var/run/sshd

EXPOSE 22

# entrypoint starts cron + sshd in the foreground
COPY provision/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

CMD ["/usr/local/bin/entrypoint.sh"]
