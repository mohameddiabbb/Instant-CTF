"""Tiny CTFd client (Python standard library only).

Logs in as the admin with a browser-style session and calls the CTFd REST API
with the session's CSRF nonce. Runs inside the CTFd image (via the `loader`
compose service) or with any Python 3.8+ on the host.
"""
import http.cookiejar
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

NONCE_RE = re.compile(r'csrfNonce["\']?\s*:\s*"([0-9a-f]+)"')
FORM_NONCE_RE = re.compile(r'name="nonce"(?:\s+type="hidden")?\s+value="([0-9a-f]+)"')


class CTFd:
    def __init__(self, url=None, name=None, email=None, password=None):
        self.url = (url or os.environ.get("CTFD_URL", "http://localhost:8000")).rstrip("/")
        self.name = name or os.environ.get("CTFD_ADMIN_NAME", "admin")
        self.email = email or os.environ.get("CTFD_ADMIN_EMAIL", "admin@instant.academy")
        self.password = password or os.environ.get("CTFD_ADMIN_PASSWORD", "ChangeMe-Instant-2026")
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))
        self.nonce = None

    # ---- low level -------------------------------------------------------
    def _req(self, method, path, data=None, json_body=None, headers=None):
        headers = dict(headers or {})
        body = None
        if json_body is not None:
            body = json.dumps(json_body).encode()
            headers["Content-Type"] = "application/json"
        elif data is not None:
            body = urllib.parse.urlencode(data).encode()
            headers["Content-Type"] = "application/x-www-form-urlencoded"
        req = urllib.request.Request(self.url + path, data=body, method=method, headers=headers)
        try:
            with self.opener.open(req, timeout=30) as r:
                return r.status, r.geturl(), r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            return e.code, e.geturl(), e.read().decode("utf-8", "replace")

    def wait_until_up(self, seconds=180):
        deadline = time.time() + seconds
        while time.time() < deadline:
            try:
                status, _, _ = self._req("GET", "/healthcheck")
                if status == 200:
                    return
            except Exception:
                pass
            print("  waiting for CTFd at %s ..." % self.url)
            time.sleep(3)
        sys.exit("CTFd did not come up at %s. Is `docker compose up -d` running?" % self.url)

    # ---- setup / login ---------------------------------------------------
    def setup_if_needed(self, ctf_name, description, user_mode="users"):
        status, final_url, html = self._req("GET", "/setup")
        if "/setup" not in final_url or status != 200:
            return False  # already set up
        m = FORM_NONCE_RE.search(html) or NONCE_RE.search(html)
        if not m:
            sys.exit("Could not find the setup form nonce.")
        form = {
            "ctf_name": ctf_name,
            "ctf_description": description,
            "user_mode": user_mode,
            "challenge_visibility": "private",      # must be logged in to see challenges
            "account_visibility": "public",
            "score_visibility": "public",
            "registration_visibility": "private",   # instructor creates accounts
            "verify_emails": "",
            "team_size": "",
            "name": self.name,
            "email": self.email,
            "password": self.password,
            "ctf_theme": "core-beta",
            "theme_color": "",
            "start": "",
            "end": "",
            "nonce": m.group(1),
            "_submit": "Finish",
        }
        status, final_url, html = self._req("POST", "/setup", data=form)
        if "/setup" in final_url:
            sys.exit("CTFd setup failed (HTTP %s)." % status)
        print("  CTFd first-time setup done (admin user '%s')." % self.name)
        return True

    def login(self):
        _, _, html = self._req("GET", "/login")
        m = FORM_NONCE_RE.search(html) or NONCE_RE.search(html)
        form = {"name": self.name, "password": self.password, "nonce": m.group(1) if m else ""}
        self._req("POST", "/login", data=form)
        _, _, html = self._req("GET", "/admin/challenges")
        m = NONCE_RE.search(html)
        if not m or "/login" in html[:0]:
            sys.exit("Admin login failed. Check CTFD_ADMIN_NAME / CTFD_ADMIN_PASSWORD.")
        self.nonce = m.group(1)
        # confirm we are admin
        me = self.api("GET", "/users/me")
        print("  logged in to %s as %s" % (self.url, me.get("name")))

    # ---- REST API --------------------------------------------------------
    def api(self, method, path, body=None, ok=(200,)):
        # CTFd only accepts the CSRF-Token header on JSON requests, so every
        # write (including DELETE) is sent as JSON.
        if body is None and method != "GET":
            body = {}
        status, _, text = self._req(method, "/api/v1" + path, json_body=body,
                                    headers={"CSRF-Token": self.nonce or "", "Accept": "application/json"})
        try:
            payload = json.loads(text) if text else {}
        except ValueError:
            payload = {"raw": text[:300]}
        if status not in ok or (isinstance(payload, dict) and payload.get("success") is False):
            raise RuntimeError("%s %s -> HTTP %s: %s" % (method, path, status, payload))
        return payload.get("data", payload) if isinstance(payload, dict) else payload

    def all(self, path):
        """GET a list endpoint, following pagination."""
        out, page = [], 1
        while True:
            sep = "&" if "?" in path else "?"
            status, _, text = self._req("GET", "/api/v1%s%spage=%d&per_page=100" % (path, sep, page),
                                        headers={"CSRF-Token": self.nonce or ""})
            payload = json.loads(text)
            out.extend(payload.get("data", []))
            pag = (payload.get("meta") or {}).get("pagination") or {}
            if not pag.get("next"):
                return out
            page = pag["next"]
