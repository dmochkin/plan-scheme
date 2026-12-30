# Plan-Scheme: technical design

How Plan-Scheme is built. What it should do is in the [PRD](prd.md); codes such as R-12 point to its
requirements, and R-12.1 to its [tests](acceptance-criteria.md). What it looks like is in the [mockup](mockups/page.html), which you can open and click.

**Status:** in progress. The foundation, the page frame and sign-in are designed. The calendar is next.

## In short
Plan-Scheme is a browser homepage that shows your day: calendar, tasks and a few AI hints. It is one
application with one database, running on a home server.

The page opens with the data saved last time, so it never waits for Google. In the background, the
app loads fresh data from all your accounts at once. As soon as a widget's data is in, the page
updates that widget. Heads-up, the AI widget, comes last, because it reads what the others loaded.

## How the parts fit together
```
[Browser] ---- asks for data ------> [Plan-Scheme app] ----> [Postgres database]
    ^                                     |
    +--- "calendar has changed" ----------+----> Google (sign-in, Calendar, Tasks)
                                          +----> ICS calendar feeds
                                          +----> AI provider (Claude Haiku)
                                          +----> Gmail (the app's own emails)
```

The browser talks only to the app, through Cloudflare, and never sees a Google token. Google, the
feeds and the AI are each reached through a connector that can be swapped. That is how development
mode runs on made-up data, without Google.

### What happens when you open the page
1. The page shows the saved data.
2. It opens one connection on which the app can send it messages (server-sent events).
3. It asks the app to load new data. The refresh button does only this step.
4. The app loads all accounts and feeds at the same time. A load is saved completely or not at all.
5. For each widget, the app sends "changed" or "failed". These messages contain no personal data and
   go only to that person's own pages.
6. The page fetches the widgets that changed.

Each load fetches the whole period, from today to the end of next week. That costs no more requests
than fetching only the changes, and it corrects earlier mistakes.

### When data is loaded
- When you open the page or press refresh.
- Every hour while a page is open, once per person, however many tabs they have.
- Pressing refresh again within 5 seconds does nothing. After that, it stops the running load and
  starts a new one.

### Google's daily limit
All users share 50,000 Google Tasks requests a day.
- One person can cause 2,000 a day by opening and refreshing. After that, their tasks load only once
  an hour until the next day. The hourly loads themselves don't count.
- At 45,000 in total, tasks stop loading for everyone, and the developer gets one email. The rest is
  kept for checking tasks off.
- Both counts start again at midnight Pacific time, when Google's does.

### When the connection drops
The page tries again after 2, 5, 10 and 30 seconds, then every 30 seconds for up to 10 minutes. The
waits vary slightly, so that not all pages come back at the same moment. Once connected, it fetches
all widgets, and asks for new data only if the last load is more than an hour old. After 10 minutes
without the server, the page blurs and shows a Refresh button.

While all is well, the app regularly sends a small "still here" message, because Cloudflare closes
silent connections.

## What it is built with
| Part | Tools |
|---|---|
| App | Java 25.0.5.1 (Eclipse Temurin), Spring Boot 4.2.1, Maven 3.10.3 |
| Sign-in | Spring Security 7.2.1 and Spring Session 4.2.0 |
| Page | React 19.3.1, TypeScript 7.1.2, Tailwind CSS 4.3.5, built with Vite 8.4.6 on Node 26.15.1 |
| Database | Postgres 17.9; Flyway 12.11.0 for the tables, JPA (Hibernate) for reading and writing |
| Tests | JUnit 6.1.3 and Testcontainers 2.0.5 (app), Vitest 5.1.2 and React Testing Library 16.3.3 (page), Playwright 1.66.1 (whole app in Chrome, Edge, Firefox and Safari's engine) |
| Code style | Spotless 3.12.0 with Google Java format 2.0.0, its code cleanups off (Java); Biome 2.6.12 (page) |
| Small helpers | @tailwindcss/vite 4.3.5, @vitejs/plugin-react 6.4.0, jsdom 31.3.0, @testing-library/dom 10.4.2 |
| Docker images | `eclipse-temurin:25.0.5.1_2-jdk-resolute` to build, `eclipse-temurin:25.0.5.1_2-jre-resolute` to run |

Node is needed only while building; it does not run on the server. Flyway, Testcontainers,
JUnit, Spring Security and Spring Session are the versions that Spring Boot brings.

## Modules
The app is built in this order. Each module works and is tested before the next one starts.

1. Foundation
2. Page frame
3. Sign-in, with roles and approval status
4. Calendar
5. Tasks
6. Sample data
7. Admin panel
8. Heads-up
9. Connected accounts
10. App emails and the privacy policy page
11. Production deployment and Google verification

### Module: Foundation
An app that starts, checks itself and keeps data safe, but doesn't show anything yet.

**Starting it.** `docker compose up` starts the app and a database in development mode.

**Folders.** `backend/` holds the Java app (package `ca.dimitrymochkin.planscheme`) and `frontend/`
the React page. One Docker build turns both into one image.

**Settings.** Every time and limit is a setting. A change needs a restart.

| What | Where |
|---|---|
| Default values | `application.yaml` |
| Values for the home server | `deploy/values.yaml` |
| Passwords and keys | encrypted outside this repository, given to the app as environment variables |

**Database.** Flyway alone creates and changes tables. Hibernate only checks at the start that they
match the code.

**Encryption.** Personal data is encrypted before it is saved, with AES-256-GCM, which is built into
Java. One component does this; no other code handles the key.
- Encrypted: names, email addresses, account labels, titles, descriptions, locations, calendar and
  task list names, Heads-up texts and Google tokens.
- Readable, because the database has to search and sort by them: dates and times, roles, IP
  addresses and Google's IDs.
- Every value has its own random start value and records which key it was encrypted with, so the key
  can be changed later.
- On its first start, the app saves one encrypted test value. On every later start, it checks that
  its key can read it.
- Development mode uses a fixed key from the repository, clearly named as such.
- If the key is lost, the encrypted data is lost too. People then sign in and connect their accounts
  again; Google still has the originals.

**Production or development.** The app records its mode in the database on the first start, in one
row that it can't change afterwards.

**Health checks.** `/health` says whether the app runs; Kubernetes uses it to restart the app.
`/health/full` also checks the database; an outside uptime check uses it to report outages. Both answer only OK
or not OK.

**The app refuses to start,** and the log says why, when:
- a setting has an impossible value;
- the recorded mode is not the one it is started in;
- the key is missing or can't read the test value;
- production mode has the development key.

The log names the setting, but never a secret value.

**For the build**
- Requirements: R-32 (personal data), R-35 (settings), R-36 (mode).
- Tests: R-32.1, R-32.3 to R-32.5, R-35.1, R-35.2, R-36.1, and R-36.2 as far as possible here. R-36.3
  needs sign-ins and Google tokens, so it is finished in the sign-in and calendar modules.
- Also test that a changed encrypted value is refused, that the same text encrypted twice looks
  different, that a value from an older key can still be read, and that without the database
  `/health` says OK and `/health/full` does not.

### Module: Page frame
The whole page with made-up data: its layout, windows and loading signs. Later modules fill in the
real content. The [mockup](mockups/page.html) shows how everything looks and behaves.

**Look.** Playful and light: white paper on a blue wall, with dark ink outlines. A cat with glasses
leans over Heads-up, which is its notebook, and writes in it while Heads-up loads. On the empty page
it holds up a page that says how to add a widget. Calendar and Tasks are plain paper, so they stay
easy to read. The colours and drawings are in the mockup.

Yellow is only for what needs attention, and red is never used on users' screens. The fonts,
Figtree for text and Oxanium for headings, are part of the app, so browsers don't contact Google for
them.

**Animations.** Plan-Scheme has no setting of its own for them. When someone has "Reduce
motion" turned on in their device's settings, the browser tells the page, and the cat and the paw
prints stay still.

**Top bar.** The app's name on the left. On the right: the admin icon (admins only), settings and
refresh.

**Widgets.** Heads-up on top, with calendar and tasks side by side below it. On a phone, all three
are in one column. Each widget has the same frame:
- its name, with three paw prints next to it, one after another, while it loads, and a happy cat face
  for a moment when it succeeds;
- its own buttons on the right;
- a "Last update" bar with a Refresh button when loading fails or takes more than 3 seconds. The
  other widgets carry on as normal;
- room for a notice, for example when an account has lost its connection.

**Widgets button.** Always in the top right corner of the widget area. Its window adds and removes
widgets and opens a widget's own settings. Those settings are kept when a widget is removed and added
again.

**Settings menu.** AI usage, Connected accounts, Time and week, "Help improve Plan-Scheme" and Sign
out everywhere. Each gets its content in the module it belongs to.

**What the app offers the page**
- the saved data of one widget;
- "load my data";
- the message connection: loading, changed, failed, still here;
- adding and removing a widget.

Until sign-in is built, the chosen widgets are forgotten when the page is reloaded. After that, they
are saved for each person.

**For the build**
- Requirements: R-19 (widgets load and fail on their own), R-20 (the page updates itself), R-22
  (loading signs), R-23 (refresh), R-26 (lost connection), R-27 (layout), R-45 (texts in one place;
  touch, keyboard and mouse), and the page's part of R-12 (when data loads) and R-49 (choosing
  widgets).
- Tests: R-19.1, R-20.1, R-22.1 to R-22.3, R-22.5, R-22.6, R-23.1 to R-23.4, R-26.1, R-26.2, R-27.1 to
  R-27.3, R-45.1, R-45.2, R-49.1, R-49.2, R-49.4, R-49.5.

### Module: Sign-in
People sign in with Google, the app remembers them, and every request is checked against their role.
The [mockup](mockups/page.html) shows the sign-in page under "Show".

**How it works**
1. Someone who isn't signed in sees the sign-in page: the cat holds up a notebook page with one
   sentence about Plan-Scheme and the Google button.
2. The button leads to Google, which asks only for permission to share their name and email address.
3. Google sends them back with their permanent Google ID, name and email address. Spring Security
   handles this exchange and checks that the answer really comes from Google.
4. The app checks the sign-in limits, then finds the account by its Google ID or creates a new one that
   waits for approval. It throws Google's sign-in token away, because it doesn't need it again.
5. The browser gets a cookie with a random number, and the person sees their page.

If they cancel at Google, or something goes wrong there, they are back on the sign-in page and no
account is created.

**Staying signed in.** Spring Session keeps the sign-ins in Postgres, so they survive restarts and new
versions.
- A sign-in lasts 365 days from the last visit. A page that is left open counts as a visit, because it
  loads data every hour. Spring Session extends its own record, but not the cookie in the browser, so
  the app sends the cookie again at most once a day.
- The record holds only the account's internal number. Spring would normally store the name and email
  address there, unencrypted.
- A sign-in that was started but not finished is deleted after 10 minutes.
- The cookie can't be read by scripts, goes only over HTTPS and isn't sent along by other websites'
  forms. Requests that change something also need Spring Security's protection against forged requests.
- "Sign out everywhere" deletes all of the person's records. Their open pages then say "Please sign in
  again" and show no data.

**Roles.** The role is read from the database at every request, so a change works at the next click.
The server refuses everything that isn't allowed for a role, whatever the page shows.

| Role | What they can reach |
|---|---|
| waiting_approval | their own page, on sample data |
| user | their own page, accounts and settings |
| admin | the same, and the admin panel |
| disabled | only the message "Temporarily disabled, please contact administrator." |
| removed | nothing; signing in again starts a new account that waits for approval |

Until the admin panel is built, the developer changes roles in the database. The first admin is always
made that way.

**Waiting for approval.** A new account has 24 hours, or 7 days once Google has verified the app. A
notice at the top of the page counts down. When the time is over, the server refuses the account at
once, and a clean-up that runs every few minutes deletes it, with its email address in the login log.

**Sign-in limits.** New, waiting and disabled accounts share 20 tries an hour from one IP address, and
200 an hour in the whole app. Above that, the sign-in page says that the server is busy. The app checks
this after Google's answer, because only then does it know who it is; users and admins are never
stopped. The counts are in the database, because two versions of the app run side by side during a
deploy.
- Pressing Cancel at Google, or a sign-in that fails there, counts as a try by an unknown person. Closing
  the tab doesn't, because the app never hears about it.
- With IPv6, one home has a huge number of addresses. The app counts all addresses with the same first
  half (the first 64 bits) as one. The login log keeps the full address.

**The visitor's IP address.** The server can be reached only through Cloudflare, which sends the visitor's
real address along with each request (`CF-Connecting-IP`). The app uses that address for the limits and
the login log. A setting turns this on for the server. It is off by default, because without Cloudflare
in front anyone could send a false address.

**Login log.** Every try is saved with the account, email address (encrypted), type of sign-in, result,
reason, role, IP address and time. Entries are deleted after 1 year.

**Saved for each person.** From now on, the chosen widgets are saved, and so is the time zone, which the
page reads from the browser at the first sign-in (Toronto if there is none).

**Signing in during development.** Development mode has no Google sign-in. Its sign-in page lists three
made-up people instead: an admin, a user and someone waiting for approval. One click signs you in, and
the automatic tests do the same. This code is not loaded in production mode, and production mode refuses
to start if it finds such a sign-in in the database.

The real Google sign-in is checked by hand before a release: the app runs on the Mac in production mode
with a temporary database, and the developer signs in with a Google test account.

**What Google needs.** A project in Google Cloud with a client ID and a client secret: one pair for the
Mac and one for the server. The developer creates them; agents never see them.

**Tables**

| Table | What is in it |
|---|---|
| account | Google ID, name and email address (encrypted), role, first sign-in, last visit, time zone |
| account_widget | which widgets a person has on their page |
| login_log | the login log above |
| sign_in_count | tries per IP address and for the whole app, with the start of the hour |
| spring_session, spring_session_attributes | the sign-ins, in Spring Session's own layout, created by Flyway |

**For the build**
- Added to the project: Spring Security, its OAuth2 client, and Spring Session for JDBC.
- Requirements: R-01 (sign-in and session), R-02 (login log), R-03 (roles), R-05 (limits), R-55 (waiting
  time), and the sign-in parts of R-04 (what Google is asked), R-26 (ended session), R-34 (time zone),
  R-36 (mode) and R-49 (widgets saved for each person).
- Tests: R-01.1 to R-01.9, R-01.11, R-01.12, R-02.1 to R-02.5, R-03.1, R-03.2, R-04.1, R-05.1 to R-05.5,
  R-05.7 to R-05.10, R-26.3, R-34.2, R-36.3 (the part about sign-ins), R-49.3 and R-55.1 to R-55.8. R-32.1 and
  R-32.3 run again, now with names and email addresses.
- Finished in later modules: sample data in R-01.1, opening the admin panel (R-01.10), changing roles
  there (R-03.3, R-03.4), deleting Google data when someone is disabled or removed (R-03.5 to R-03.9),
  and the alert email about an admin (R-05.6).
- Also test that production mode has no way to sign in as a made-up person, that the saved sign-ins
  contain no name or email address, and that a request without the forgery protection is refused.

## Project setup

### Repositories
- [plan-scheme](https://github.com/dmochkin/plan-scheme): the code, public. Changes reach `main` only
  through a pull request.
- A private repository keeps the deployment runbook and working notes.

### Where it runs
- **Development and tests:** in Docker on a Mac. Nothing else has to be installed to build or test.
- **Production:** on a home server running Kubernetes (k3s), using the Helm chart that all apps there
  share. The server builds the image from the same Dockerfile.
- **Limits in production:** 1 GB of memory and 1 processor core for the app, and 2 GB and 2 cores for
  everything in its namespace, because the old and new version run side by side during a deploy. The
  chart's reservation of 5% of a core stays.

### Creating the Java project
On start.spring.io, unpacked into `backend/`:

| Field | Value |
|---|---|
| Project, language, packaging | Maven, Java 25, Jar |
| Spring Boot | 4.2.1 |
| Group, artifact | `ca.dimitrymochkin`, `plan-scheme` |
| Package | `ca.dimitrymochkin.planscheme` |
| Dependencies | Spring Web, Spring Data JPA, PostgreSQL Driver, Flyway Migration, Validation, Spring Boot Actuator, Testcontainers |

### Checks
- **Before every commit** (`scripts/check.sh`): code style, the TypeScript check, and all Java and page
  tests. Parts that don't exist yet are skipped.
- **On every pull request** (`.github/workflows/checks.yml`): the same, plus a scan for secrets and the
  browser tests, once there is a page.
- Everything runs in Docker. Database tests use a real, temporary Postgres in the server's version.

### Practising a deploy
Before the first deploy, and whenever the deploy settings change, a script tries it out on the Mac. It
starts a small copy of the server's Kubernetes (k3d, with the same k3s version, which is in the runbook), deploys the app with the shared
chart, `deploy/values.yaml` and a small local values file (web address, development mode, a temporary
Postgres), and deletes everything afterwards. It passes when the app starts within its limits,
`/health` answers, and a second deploy replaces the first. k3d, kubectl and Helm are already
installed.

After the first real deploy, leave a page open and check that its connection survives Cloudflare.

### Still to write
- The secrets the app needs besides those for sign-in, and where they are all kept.
- Any software still to install.

## Open questions
- **How do repeating tasks and subtasks behave?** What Google returns for a repeating task, what
  undoing one does, and what completing a main task does to its subtasks (R-59, R-60). Test with a
  Google test account before building tasks.
- **Can we skip task lists that haven't changed?** Only if Google updates a list's date when a task in
  it changes. That would make a load up to five times cheaper. Test with a Google test account before
  building tasks.
- **How do we tell a lost connection from access that was taken away?** The first keeps the data
  (R-25), the second deletes it (R-48), but Google may give the same answer for both. Test with a
  Google test account before building connected accounts.
