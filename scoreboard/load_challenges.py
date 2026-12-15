#!/usr/bin/env python3
"""Load every Instant Academy CTF challenge into CTFd.

  docker compose run --rm loader                     # normal use
  docker compose run --rm loader load_challenges.py --wipe   # delete all challenges first
  python3 load_challenges.py                         # from the host (CTFD_URL=http://localhost:8000)

Safe to run again: challenges are matched by name and updated in place, and
their flags (and hints, if any) are replaced. Solves already recorded are kept.

Flags are written to CTFd as server-side static flags. Players never see them:
the CTFd API only returns flags to admins.
"""
import argparse
import json
import os
import sys

from ctfd_client import CTFd

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", default=os.path.join(HERE, "challenges.json"))
    ap.add_argument("--target", help="URL students attack (overrides 'target' in the JSON)")
    ap.add_argument("--wipe", action="store_true", help="delete ALL existing challenges first")
    ap.add_argument("--mode", default="users", choices=["users", "teams"],
                    help="CTFd user mode, only used on first-time setup (default: users)")
    args = ap.parse_args()

    spec = json.load(open(args.file, encoding="utf-8"))
    target = args.target or os.environ.get("CTF_TARGET") or spec.get("target", "http://localhost:8080")

    c = CTFd()
    c.wait_until_up()
    c.setup_if_needed(
        "Instant Academy CTF",
        "Hack the Instant Portal, get a shell, become root. Flags look like INSTANT{...}.",
        user_mode=args.mode,
    )
    c.login()

    existing = {ch["name"]: ch for ch in c.all("/challenges?view=admin")}
    if args.wipe:
        for ch in existing.values():
            c.api("DELETE", "/challenges/%d" % ch["id"])
        print("  wiped %d existing challenges" % len(existing))
        existing = {}

    total = 0
    for ch in spec["challenges"]:
        body = {
            "name": ch["name"],
            "category": ch["category"],
            "description": ch["description"].replace("{target}", target),
            "value": int(ch["value"]),
            "type": "standard",
            "state": ch.get("state", "visible"),
        }
        if ch["name"] in existing:
            cid = existing[ch["name"]]["id"]
            c.api("PATCH", "/challenges/%d" % cid, body)
            for f in c.api("GET", "/challenges/%d/flags" % cid):
                c.api("DELETE", "/flags/%d" % f["id"])
            for h in c.api("GET", "/challenges/%d/hints" % cid):
                c.api("DELETE", "/hints/%d" % h["id"])
            action = "updated"
        else:
            cid = c.api("POST", "/challenges", body)["id"]
            action = "created"

        flags = ch.get("flags") or [ch["flag"]]
        for flag in flags:
            c.api("POST", "/flags", {"challenge": cid, "content": flag,
                                     "type": "static", "data": "case_sensitive"})
        for i, h in enumerate(ch.get("hints") or []):
            if isinstance(h, str):
                h = {"content": h, "cost": 0}
            c.api("POST", "/hints", {"challenge_id": cid, "title": h.get("title", "Hint %d" % (i + 1)),
                                     "content": h["content"], "cost": int(h.get("cost", 0))})
        total += body["value"]
        print("  %-8s %-18s %-8s %4d pts  %s" % (ch.get("id", ""), ch["name"], ch["category"],
                                                 body["value"], action))

    stale = sorted(set(existing) - {ch["name"] for ch in spec["challenges"]})
    for name in stale:
        print("  NOTE: '%s' is in CTFd but not in challenges.json (left alone; use --wipe to remove)" % name)

    print("Done: %d challenges, %d points on offer. Scoreboard: %s" % (len(spec["challenges"]), total, c.url))


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as e:
        sys.exit("ERROR: %s" % e)
