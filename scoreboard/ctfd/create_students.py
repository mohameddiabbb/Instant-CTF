#!/usr/bin/env python3
"""Create student accounts in CTFd from a CSV.

  docker compose run --rm loader create_students.py students.csv

students.csv columns: name,email[,password]
  - Leave password blank and one is generated.
  - Accounts that already exist (same name) are skipped, not changed.

Writes the logins to student_logins.csv (INSTRUCTOR ONLY) so you can hand
each student their own slip.
"""
import csv
import os
import secrets
import string
import sys

from ctfd_client import CTFd

HERE = os.path.dirname(os.path.abspath(__file__))
ALPHABET = string.ascii_letters + string.digits


def gen_password():
    return "".join(secrets.choice(ALPHABET) for _ in range(10))


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "students.csv")
    out = os.path.join(HERE, "student_logins.csv")
    rows = [r for r in csv.DictReader(open(src, encoding="utf-8")) if (r.get("name") or "").strip()]

    c = CTFd()
    c.wait_until_up()
    c.login()
    existing = {u["name"] for u in c.all("/users?view=admin")}

    # Open the output first, and save each login as soon as it is created, so a
    # crash can never leave accounts whose passwords nobody has.
    new_file = not os.path.exists(out)
    made = []
    with open(out, "a", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["name", "email", "password"])
        if new_file:
            w.writeheader()
        for r in rows:
            name = r["name"].strip()
            email = (r.get("email") or "").strip() or "%s@students.instant.academy" % name.lower().replace(" ", ".")
            if name in existing:
                print("  skip   %s (already exists)" % name)
                continue
            pw = (r.get("password") or "").strip() or gen_password()
            c.api("POST", "/users?notify=false", {"name": name, "email": email, "password": pw,
                                                  "type": "user", "verified": True, "hidden": False,
                                                  "banned": False})
            w.writerow({"name": name, "email": email, "password": pw})
            f.flush()
            made.append(name)
            print("  create %s" % name)
    print("Done: %d created. Logins saved to %s" % (len(made), os.path.basename(out)))


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as e:
        sys.exit("ERROR: %s" % e)
