# Scoreboard

The new platform (`platform/`) is the scoreboard now: accounts, flag
submission, ranking, freeze, submissions feed, exports and student import all
moved into it, backed by Postgres so it can run on Vercel.

`ctfd/` is the original CTFd 3.7.7 setup (Docker Compose + loader scripts),
kept unchanged as a fallback if you ever need to run the event fully offline.
Real student lists were not copied; use `ctfd/students.template.csv`.
