# Plan-Scheme: technical design

How Plan-Scheme is built. What it should do is in the [PRD](prd.md); codes such as R-12 point to its
requirements, and R-12.1 to its [tests](acceptance-criteria.md). What it looks like is in the [mockup](mockups/page.html), which you can open and click.

**Status:** in progress. The foundation, the page frame, sign-in and the calendar are designed. So are
tasks, except for a trial with Google, and the sample data. The admin panel is next.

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
| ICS feeds | ical4j 4.5.2 |
| Page | React 19.3.1, TypeScript 7.1.2, Tailwind CSS 4.3.5, built with Vite 8.4.6 on Node 26.15.1 |
| Database | Postgres 17.9; Flyway 12.11.0 for the tables, JPA (Hibernate) for reading and writing |
| Tests | JUnit 6.1.3 and Testcontainers 2.0.5 (app), Vitest 5.1.2 and React Testing Library 16.3.3 (page), Playwright 1.66.1 (whole app in Chrome, Edge, Firefox and Safari's engine) |
| Code style | Spotless 3.12.0 with Google Java format 2.0.0, its code cleanups off (Java); Biome 2.6.12 (page) |
| Small helpers | @tailwindcss/vite 4.3.5, @vitejs/plugin-react 6.4.0, jsdom 31.3.0, @testing-library/dom 10.4.2, @types/react 19.3.4, @types/react-dom 19.3.0, @types/node 26.6.12 |
| Docker images | `eclipse-temurin:25.0.5.1_2-jdk-resolute` to build, `eclipse-temurin:25.0.5.1_2-jre-resolute` to run; `node:26.15.1-trixie-slim` to build the page; `postgres:17.9-trixie` for the database |
| Test virtual machine | Colima 0.10.3 (with Lima 2.3.0), no Mac folders shared, 4 cores, 4 GB |

Node is needed only while building; it does not run on the server. Flyway, Testcontainers,
JUnit, Spring Security and Spring Session are the versions that Spring Boot brings.

**New packages.** A package that isn't listed yet is added here with the version agreed at design or
software design time, without asking again. Updating a listed version needs the user's approval.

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

**Ports.** On the Mac only (`127.0.0.1`): the app on 8080 and Postgres on 5432. Chosen on 2026-12-31:
the usual Java and Postgres ports. Later apps count up (8081 and 5433, then 8082 and 5434).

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
`/health/full` also checks the database; an outside uptime check uses it to report outages. Both answer the Spring Boot way:
`{"status":"UP"}` with status 200, or `{"status":"DOWN"}` with status 503. Chosen on 2026-12-31: a
standard convention is used before a personal choice. The address stays `/health` rather than
Spring's default `/actuator/health`, chosen on 2026-12-31: apps in any language can offer it.
Liveness and readiness have no separate addresses, unlike Spring's usual split: one copy of the app
runs, so there is nowhere else to send visitors. Revisit this if several copies ever run.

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

### Module: Calendar
The calendar widget with real events: from the Google account a person signs in with, and from ICS feeds.
More Google accounts come in the module for connected accounts.

**Asking for access.** When an approved person adds their first calendar or tasks widget, Google asks them
to allow reading their calendars and using their tasks. The app then keeps one long-lived token,
encrypted. The short-lived tokens made from it stay in memory. Someone who refuses sees only ICS feeds,
and can allow access later in the settings.

**Loading from Google**
1. Ask for the list of the account's calendars. A new calendar shows by itself.
2. Ask for the events of all those calendars at the same time, from the start of today to the end of next
   week in the person's time zone. Google already splits repeating events into single ones.
3. Leave out working location ("Home", "Office"). Everything else shows, birthdays and focus time included.
4. Save all of the account's events together. If one calendar fails, the account's old events stay and the
   widget shows its "Last update" bar.

These are plain web requests with Spring's own HTTP client. Long answers come in pages, and the app reads
them all.

**Loading ICS feeds.** A feed is the same for everyone, so it is downloaded and saved once, however many
people picked it. It loads when one of them opens or refreshes the page, but at most once every 5 seconds.
- ical4j reads the file and works out repeating events, including single dates that were moved or
  cancelled.
- The saved copy covers one day more on each side than anyone needs, because people live in different time
  zones.
- A time without a time zone is taken as the feed's own time zone, or Toronto if the feed names none.
- An event that can't be read is skipped and noted in the log by its ID. The rest of the feed still loads.

**Adding feeds.** This module builds the server part, for admins only: check, add, remove, and mark as
holidays. The buttons come with the admin panel. Until then, the developer adds feeds with a command that is
in the runbook. A feed is refused, with the reason, when:
- it can't be reached within 10 seconds, or is bigger than 5 MB;
- it isn't a working ICS file;
- its address, or one it redirects to, is inside the home network. This is checked at every load, so that a
  feed can never reach the other apps on the server.

**Showing events.** The server puts the list together for each person:
- **Today and upcoming:** by the person's time zone and first day of the week. All-day events come first. An
  event over several days is listed under each of them, with its range.
- **Same event:** entries are the same when their shared event ID and their start time match, never because of
  the title. They become one event with a tag for each calendar. If the details differ, the person's own
  account wins, then the other accounts, then the feeds.
- **Many calendars:** an event in 1 or 2 calendars shows their tags. From 3 on, which is a setting, it shows one
  line that counts the answers, such as "11 calendars: 8 yes, 1 maybe, 2 no answer", or only "11 calendars"
  for an event without guests. The details window always lists every calendar with its tag and answer. Hidden
  calendars don't count.
- **Holidays:** entries from Google's holiday calendars and from feeds marked as holidays are compared by name,
  with the rules in R-58. The table of other spellings is a file in the project.
- **Invitations:** each calendar's tag shows its own answer, for example "Family: yes" and "Personal: no". The
  other two are "maybe" and "no answer". An event without guests shows none. When every calendar shown for it
  said no, the event is paler.

**Details window.** Descriptions can contain HTML. The page keeps only the text, so nothing in it can run.

**Choosing calendars.** The filter saves, for each person, which calendars they hid and which feeds they
picked. A feed starts unpicked, and that doesn't count as "modified"; only a hidden calendar does.

**Cleaning up.** After midnight in the person's time zone, events that have ended are deleted.

**Development mode** uses made-up calendars and a few sample ICS files, and never contacts Google.

**Tables**

| Table | What is in it |
|---|---|
| google_connection | whose it is, the Google account ID, email address and token (encrypted), whether it works, last load |
| calendar | the calendars of each connection: Google's ID (encrypted when it is an email address), name (encrypted), main or not, holidays or not |
| calendar_hidden | which calendars a person hid |
| feed | address, name, holidays or not, last load, last problem |
| feed_picked | which feeds a person picked |
| event | calendar or feed, shared event ID, start and end, all-day or not, answer; title, place, description and link (encrypted) |

**Still to decide**
- Whether Heads-up treats the time of a declined event as free. Decided with Heads-up.

**For the build**
- Added to the project: ical4j 4.5.2 (BSD licence; its licence text goes into the app's image). The first test
  is that it works with Java 25.
- Requirements: R-09 (today and upcoming), R-10 (feeds), R-11 (tags), R-13 (nothing scheduled), R-50 (details
  window), R-51 (filter), R-58 (same event, holidays), R-64 (invitations), and the calendar parts of R-04
  (access), R-12 (when data loads), R-21 (saved data first), R-22 (loading and failing), R-33 (what is kept) and
  R-34 (time zones).
- Tests: R-04.2 to R-04.6, R-09.1 to R-09.8, R-10.1 to R-10.6, R-11.1, R-11.2, R-12.1 to R-12.5, R-13.1, R-13.2,
  R-34.1, R-34.4, R-34.5, R-36.3 (the part about Google tokens), R-50.1 to R-50.4, R-50.6, R-51.1, R-51.2, R-51.4,
  R-51.5, R-58.1 to R-58.9 and R-64.1 to R-64.7. Parts about tasks wait for the tasks module.
- Finished in later modules: two people with the same account (R-51.3), more than 5 accounts (R-51.6), changing the
  time zone in the settings (R-34.3), and access that was taken away (R-48).
- Also test repeating events across a clock change, a repeating event with one date moved and one cancelled, an
  answer in several pages, and a feed that redirects into the home network.

### Module: Tasks
The tasks widget with real Google Tasks, and checking them off. This is the only thing Plan-Scheme changes at
Google.

**Loading from Google**
1. Ask for the account's task lists.
2. Ask for the tasks of all lists at the same time: the open ones, and those finished today in the person's time
   zone. Tasks assigned to the person in Google Docs or Chat are asked for too; Google leaves them out
   otherwise.
3. Save all of the account's tasks together, as with events.

Google gives a due date but no time of day. Every request is counted for the daily limits ("Google's daily
limit" above).

**Showing tasks**
- **Order:** overdue ones first, the oldest on top; in "Anytime", forgotten ones first. Then the others, in
  Google's order. A task that is checked off stays where it is.
- **Tags:** a task from the account's main list shows the account's label ("Personal"). Other lists add their
  name ("Personal · Errands").
- **Long tabs:** a tab shows its first 15 tasks, then a row such as "65 more tasks". It opens a window with
  the rest, in pages that are as long as the screen allows, with Previous and Next. Tasks can be checked off
  there too. A main task and its subtasks always stay together, even if a page gets longer. The window with
  tasks due at later dates has the same pages.

**Checking off and undoing**
1. A paw print takes the place of the checkbox.
2. The app sends the change to Google, and saves it in the database only after Google's answer.
3. The task is crossed out, on all of the person's open pages.

- If Google can't be reached or doesn't answer within 10 seconds, the task goes back to how it was, and a notice
  names it.
- A main task with its subtasks: the subtasks are saved first, one by one, and the main task last. If that stops
  halfway, what was saved stays done, the rest stays open, and the notice names the open ones. Google can't
  save several tasks as all or nothing.
- A load that started before the check-off may still bring the old state. Its answer for that task is ignored.
- Two people who connected the same account see each other's check-offs after their next load.

**Counting finished tasks.** At the end of the person's day, the app saves how many tasks were finished that day,
in Plan-Scheme or in Google, and deletes the tasks themselves. A task that was undone doesn't count.

**Development mode** has made-up tasks that can be checked off, and can pretend that Google is slow or can't be
reached.

**Tables**

| Table | What is in it |
|---|---|
| task_list | the lists of each connection: Google's ID, name (encrypted), main or not |
| task | list, Google's ID, main task, due date, last change, position, finished when, assigned or not; title, description and link (encrypted) |
| tasks_done | person, day, number of finished tasks |
| google_requests | requests to Google Tasks per day, for each person and in total |

**Still to decide**
- From a trial with a Google test account: the first two open questions at the end of this document, and
  whether assigned tasks can be checked off.

**For the build**
- Requirements: R-14 (tabs), R-17 (saving), R-52 (checking off), R-53 (forgotten tasks), R-59 (subtasks), R-60
  (repeating tasks), and the task parts of R-04 (access), R-12 (daily limits), R-33 (what is kept) and R-50 (details
  window).
- Tests: R-12.6 to R-12.11, R-14.1 to R-14.10, R-17.1 to R-17.7, R-52.1 to R-52.5, R-53.1 to R-53.4, R-59.1 to
  R-59.6, R-60.1 to R-60.3, R-33.6, R-50.5, and the parts about tasks in tests of the calendar module.
- Finished in later modules: tasks of connected accounts (in R-52.1) and the email at 45,000 requests (in R-12.10).
- Also test a check-off during a running load, and a check-off on one page that shows on another.

### Module: Sample data
What someone sees while waiting for approval: the real app, with made-up events, tasks and hints. The
[mockup](mockups/page.html) shows it under "Show", "Waiting for approval".

**The samples.** Everyone gets the same set: the events, tasks and hints of the mockup, in one file in the project.
Its dates count from today, so "tomorrow's flight" is always tomorrow. The app creates the set when the page asks
for it and saves only what each person checked off. Google Calendar, Google Tasks and the AI are never contacted
for it.

**How it is labelled**
- Every tag starts with "Sample", such as "Sample · Family". That also keeps samples apart from real ICS feeds next
  to them.
- Heads-up has "Sample text" in small letters under its hints.
- One note at the top of the page says that this is sample data and that the account waits for approval, with the
  time left and the administrator's address.
- In the details window, the button to Google is greyed out. Clicking it says "This is sample data".

**Using it.** Refresh works as always, with paw prints and the happy cat, and without a made-up delay. Tasks can be
checked off and undone. When someone checks off a task that a hint is about, that hint disappears; it comes back
when the task is undone. There is no warning about old text here, because no new text would be written.

**After approval,** the widgets stay and the samples and their check-offs are deleted. The calendar and tasks widgets
show a note with a "Connect Google" button, and Google asks for access only when it is pressed. Until then, Heads-up
says that it needs the calendar or the tasks first.

**After Google has verified the app,** a setting lets waiting people connect their own calendars and tasks. Until they
do, they see the samples. Afterwards they see only their own data.

**Table:** sample_done, with the person and the sample task they checked off.

**For the build**
- Requirements: R-56 (sample data), and the parts of R-04 (access after approval) and R-55 (note with the time left)
  that show on the page.
- Tests: R-01.1 (now complete), R-49.7, R-55.4, R-56.1 to R-56.11.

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
- **Before every commit** (`scripts/check.sh`): code style, the TypeScript check, all Java and page
  tests, and a test that the built app serves the page and answers `/health`.
- **On every pull request** (`.github/workflows/checks.yml`): the same, plus a scan for secrets and the
  browser tests, once there is a page.
- Everything runs in Docker. Database tests use a real, temporary Postgres in the server's version.
- Tests that need to control Docker (Testcontainers) run in a separate virtual machine that can't
  reach the Mac's files. Chosen on 2026-12-31: control of Docker Desktop would expose the home folder.
- The checks are two scripts. `scripts/check.sh` only starts a container in that virtual machine and
  sends it a copy of the project. The test steps are in `scripts/test-in-vm.sh`, which runs in that
  container. Chosen on 2026-12-31, so that a change to the
  test steps can't run anything on the Mac through the check.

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
