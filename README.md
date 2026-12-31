# Plan-Scheme

A browser homepage that shows your day at a glance: your calendars, your tasks, and a few short AI
hints about what is easy to overlook.

![The Plan-Scheme page: a cat writing AI hints in a notebook on top, today's calendar and tasks side by side below](docs/images/page.png)

*A mockup with made-up events and tasks.*

**Status:** being built. The app starts and serves an empty page; the design is written module by module.

## Run it
You need Docker. In the project folder:

```bash
docker compose up --build
```

The page is then at http://127.0.0.1:8080, the health check at http://127.0.0.1:8080/health, and
Postgres on port 5432. This is development mode, for your own computer only.

To run the tests and code style checks, and to check that the built app answers, use
`bash scripts/check.sh`. It sends a copy of the project into a container in the test machine, where
`scripts/test-in-vm.sh` runs the steps, so that a change to them cannot run anything on your computer through the check.
It needs a separate
[Colima](https://github.com/abiosoft/colima) virtual machine for the tests, created once with
`colima start tests --cpus 4 --memory 4 --vz-rosetta --mount none --activate=false`. The checks refuse a
machine that can see your home folder; `colima delete tests` removes it with everything in it.

## Why
Calendars and tasks live in different apps and accounts, so events get missed and tasks slip.
Plan-Scheme puts them on the page you see every time you open a browser. It only shows them; you
still manage them in the apps they come from. The one exception is checking off a task.

## What it will do
- **Calendar:** today and upcoming events from several Google accounts and ICS feeds. An event that is
  in more than one calendar shows once.
- **Tasks:** Google Tasks from all connected accounts. Overdue and forgotten tasks stand out, and you
  can check tasks off.
- **Heads-up:** at most four short lines written by AI, such as what to prepare for tomorrow or which
  task fits into your free time. You choose which widgets and accounts the AI may read.

## How it will work
- **Fast:** the page shows saved data at once, then updates each widget as fresh data arrives.
- **Private:** names, titles, descriptions and Google tokens are encrypted before they are saved. The AI
  gets only titles, dates, times and calendar names.
- **Forgiving:** when one account or service fails, the rest of the page keeps working.

Planned with Java 25 and Spring Boot 4.2, React 19 with TypeScript and Tailwind CSS, and Postgres 17,
in Docker on a home server running Kubernetes. All exact versions are in the
[design](docs/design.md#what-it-is-built-with).

## Read more
| Document | What is in it |
|---|---|
| [Design](docs/design.md) | How it is built: the parts, how data is loaded, encryption, checks |
| [Product requirements](docs/prd.md) | What it does, for whom, and how success is measured |
| [Acceptance criteria](docs/acceptance-criteria.md) | The 307 tests it has to pass |
| [Mockup](docs/mockups/page.html) | The page to click through. Download the file and open it in a browser |
