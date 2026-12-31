# PRD: Plan-Scheme

What Plan-Scheme does and for whom. How it is built is in the [design](design.md).

**Status:** approved on 2026-12-25.

## Problem
Calendars, tasks and other everyday numbers live in different apps, and a digest email goes
stale as soon as it's sent. Events get missed, tasks slip, and the day turns into catching up.

Plan-Scheme is a browser homepage that shows the day at a glance, made of widgets the user
chooses. The first release has three: calendar, tasks, and Heads-up, a short AI text that
points out what is easy to overlook. Later, the user's other apps can add their own widgets.
It runs at planscheme.dimitrymochkin.ca, where a new account starts on sample data. It replaces
the earlier scheduled-email briefing. No target date; built as we go.

**Value proposition:** today at a glance, the moment you open a browser. Plan-Scheme shows;
the original apps manage.

**Value hypothesis:** with the dashboard as the browser homepage, missed events and delayed
tasks drop from about 2 in 10 a week to about 1 in 10 within a month. The "2 in 10" is
assumed; it is measured during the first 2 weeks before the comparison is relied on.

## Goals
- See today, and what is coming, in one place every time a browser opens.
- Never miss or mis-time an event across all connected calendars.
- Make it easy to add new widgets later, including ones fed by the user's own apps.
- Keep AI cost at or under $10/month, and send the AI only what the user allows.

## Not in scope (this release)
- Adding, editing or deleting calendar events or tasks; the only change possible is checking a
  task off
- Sharing calendars or tasks between Plan-Scheme users
- Widgets other than calendar, tasks and Heads-up
- Email or push notifications to users (the app's own emails, R-43, are in)
- Everything under "Later" below, until it is designed and approved as its own change

## Users and main uses
User stories:
1. As a user, I sign in with Google once and stay signed in, so the page opens straight to my day.
2. As a user, I choose which widgets my page shows.
3. As a user, I see today's events from all my connected calendars and ICS feeds, all-day
   events first, and switch to "upcoming" for the rest of this week and all of next week.
4. As a user, I see my tasks in three tabs: today, upcoming and Anytime. Overdue tasks stand
   out in today.
5. As a user, I check a task off, and undo it the same day if it was a mistake.
6. As a user, I connect more Google accounts, for example a family account, and see their
   calendars and tasks next to my own.
7. As a user, I click an event or task to see its details, and go on to the app it came from.
8. As a user, I read a few short lines that point out what I might overlook: what to prepare,
   what belongs together, how to start a stuck task, and what fits into my free time.
9. As a user, I decide which widgets and which connected accounts the AI may read.
10. As a user, in my settings I choose the first day of the week, a 24-hour (default) or
    12-hour clock and my time zone, and I can sign out everywhere. In Heads-up's own settings I
    choose the hours that count as free time.
11. As an admin, I approve accounts, change roles, manage ICS feeds, and see connection
    problems.
12. As a new person, I sign in and look around on sample data before an admin approves me.

## Requirements (MVP)
Numbered, so tasks and tests can refer to them. Every timing and limit is a
configuration setting; the numbers below are defaults (R-35). Times are in the user's
time zone (R-34).
A new requirement gets the next free number and a dropped number is not used again, so the
numbers are not in order. The dropped ones are listed at the end of this section.

### Access and roles
- R-01: Sign-in is by Google only. Anyone with a Google account can sign in; a new account
  starts as waiting_approval and is deleted after a waiting time unless approved (R-55). A
  session lasts 365 days from the last visit; a page that is left open counts as a visit. User settings have "sign out everywhere", which
  includes the device it is pressed on. The first admin is set by the developer in the
  production database.
- R-02: Every login attempt is logged: user ID and email (empty when unknown), sign-in type,
  success or failure, reason, role at that moment, IP address and time. Entries are kept for 1
  year, then deleted. The privacy policy says so.
- R-03: Roles: waiting_approval, admin, user, disabled, removed.
  - Waiting_approval sees the app on sample data for a limited time (R-55, R-56).
  - User sees and manages only their own page, connected accounts and settings.
  - Admin can do everything a user can, and uses the admin panel (R-29). An admin cannot change
    another admin or make someone an admin; only the developer can, in the database.
  - Disabled sees only "Temporarily disabled, please contact administrator." The app's Google
    access for that user ends and their Google data is purged.
  - Removed deletes the user's data, wipes their email from the login log, and keeps only their
    Google account ID. If they sign in again they start fresh as waiting_approval; to keep
    someone out, an admin uses disabled.
  - A role change reaches a person who is signed in at their next click or refresh.
- R-05: Inactive accounts (unknown, waiting_approval and disabled) can make at most 20 sign-in
  attempts an hour from one IP address. The hour starts with the first such attempt. From the
  21st, the person is told the server is busy and to try again later. Across the whole app the
  limit for them is 200 an hour. Refreshing the page is not a sign-in; cancelling at
  Google counts as an attempt. All IPv6 addresses of one home count as one address. More than 200 sign-ins an
  hour by one admin sends the developer an alert email (R-43), at most one an hour.
- R-55: A waiting_approval account is deleted with all its data when its waiting time is over,
  counted from its first sign-in, unless an admin approves it, which makes it a user. The
  waiting time is 24 hours until Google has verified the app and 7 days after that; both are
  settings. Until then a warning at the top of the page counts down the time left ("6 days", "23
  hours", "3 minutes") and says to contact the administrator to be approved, with the address of
  the app's Gmail account (R-43). Deletion also wipes the person's email from the login log.
  Afterwards they can sign in again and start from nothing, with a new waiting time.
- R-56: A waiting_approval account starts with the same empty page as everyone (R-49). Each
  widget it adds shows sample data, with no connection to Google: sample events, sample tasks,
  or a ready-made Heads-up text that costs no AI money. The page explains why it shows sample
  data. Sample tasks can be checked off and undone; they stay on screen, crossed out, for as
  long as the account lasts. Sample data is always clearly labelled: every tag
  starts with "Sample". Its dates count from today. After approval the widgets stay, the samples are
  gone, and the calendar and tasks widgets show a "Connect Google" button. It can show next to ICS
  feeds the person picks. Until Google has verified the app, only approved accounts can connect
  real calendars and tasks, because of Google's limit of 100 (R-31). After that, a
  waiting_approval account can connect its own calendars and tasks too, but no other accounts; a
  setting switches this on. It can also pick ICS feeds (R-10).

### Google access and connected accounts
- R-04: The first sign-in asks only for name and email. Access to calendars and tasks is asked
  for when a user who may connect (R-56) adds their first calendar or tasks widget, or presses "Connect
  Google" in one they added while waiting for approval, and none of
  that data is stored before it. Calendar access is read-only. Tasks access is full, because
  Google has no permission for only completing tasks; the app uses it only to check tasks off
  and to undo that. A user who refuses sees only ICS feeds, and can grant access later in
  settings. A user who allows only calendars or only tasks sees what they allowed, and the other
  widget shows a "connect" note.
- R-46: An approved user can connect up to 10 more Google accounts as sources of calendars and
  tasks, by signing in to each at Google from their own Plan-Scheme settings.
  - A connected account is not a user and has no role.
  - The user can give each of their accounts, their own included, a label such as "Family", and
    change it in settings. The widgets show the label, or the email address when there is none.
    Filters and settings always show the email address, with the label below it.
  - Settings show for each account whether its connection works, with "Connect again" when it is
    broken, and how to disconnect it.
  - While an account connects, its button reads "Connecting" with the loading sign of R-22.
  - Several users can connect the same account. Each has their own connection.
  - If a connected account also signs in as itself, it becomes a normal new account (R-01) that
    inherits nothing. Accounts are never linked or merged automatically.
  - Google accounts are identified by Google's permanent account ID, never by email.
- R-47: A user can disconnect an account, or take back their own access, at any time in
  settings, after a confirmation. That user's stored data from the account is purged.
  - Disconnecting a connected account changes nothing for other users who connected it. The app
    cancels its access at Google only when no other user still uses that Google account, because
    Google cancels it for everyone at once.
  - When someone takes back access to the Google account they sign in with, the app removes that
    account and its data from every user who connected it, and cancels its access at Google.
- R-57: When an account or ICS feed disappears from a user's page through someone else's action,
  or because access was revoked at Google (R-48), the user sees a small one-time notice at the
  top of the page saying what was removed. It stays until the user closes it with an [x]. After
  a revoked access it has a "connect again" link.
- R-48: Data is also purged when Google answers that access was revoked, but never on a
  temporary error. Connecting again reloads everything.

### Widgets
- R-49: Each user chooses which widgets their page shows. A new page is empty, with a
  "Widgets" button and a notice that no widget is connected yet and to click it to add the first one.
  The button stays in the same spot afterwards. It opens a window that lists all widgets, each with
  "Add" or "Remove", so nothing is removed by accident while scrolling on a phone.
  Widgets are display only, apart from checking tasks off.
  - Settings that matter to one widget only belong to that widget, not to the global settings: free
    time (R-37) for Heads-up, hidden calendars (R-51) for the calendar.
    They start with defaults when the widget is first added, and are kept when it is removed and
    added again.
- R-50: Clicking an event or task opens a popup with its details (title, date and time, calendar
  or task list, location, description) and a button that goes to the app it came from. When the
  source has no page to open, as with many ICS events, the button is greyed out, and clicking it
  shows a small message that says why.
- R-19: Each widget loads and fails on its own.
- R-27: Layout. On a desktop, Heads-up is on top, almost like a title, with calendar and tasks
  side by side below it. On a phone: Heads-up, then calendar, then tasks. Each widget has its
  fixed place, whatever order it was added in. The [mockup](mockups/page.html) shows it.

### Calendar widget
- R-09: The widget switches between "today" and "upcoming". Upcoming shows the rest of the
  current week, from now on, and all of the next week. Example: on Sunday, December 20 it shows
  the rest of that day and December 21–27; on Monday, December 21 it shows both weeks. The week
  starts on Monday; the user can pick another day. All-day events come first within each day.
  The clock is 24-hour, or 12-hour if the user picks it. An event that runs past midnight or
  over several days shows its range, from–to, in both views; in upcoming it is listed under each
  day it covers.
- R-58: The same event in several calendars shows once, with the tag of each calendar it is in.
  A public holiday shows once as a plain mention without a tag, however many calendars have it.
  Holidays are events from Google's own holiday calendars and from ICS feeds an admin marked as
  holidays; two on the same day are the same holiday when their names match after
  ignoring capitals, kinds of apostrophe and notes in brackets such as "(regional holiday)", when
  one is part of a double name such as "Boxing Day / Christmas Holiday", or when a small table of
  other spellings says so. The shortest name shows. No AI is used. An event a person added
  themselves, such as "Thanksgiving" or "Friendsmas", is a normal event and always shows.
- R-64: An invitation shows, next to each calendar's tag, the answer given there: "Family: yes",
  "Personal: no", "maybe" or "no answer". Declined invitations stay on the page; an event that every
  calendar shown for it declined is paler. An event without guests shows no answer. An
  event in 3 or more calendars shows one line instead of the tags, such as "11 calendars: 8 yes, 1
  maybe, 2 no answer"; the popup (R-50) lists them all. Calendars the user hid don't count. Google's "working
  location" entries do not show; birthdays, focus time and "out of office" do.
- R-51: For each connected account, the user chooses which of its calendars show, with a filter
  button in the style of Word and Excel (a funnel). While any calendar is hidden, the button has
  a clearly different "modified" look. A calendar added later shows by itself. After a failed load
  the button is hidden until the calendar loads again. The filter lists the calendars per account;
  with more than 5 accounts, each starts as one line that opens.
- R-10: Only admins add and remove ICS feeds, and can mark a feed as holidays (R-58). Each user
  picks the feeds they want. A feed is loaded once for everyone who picked it. Addresses inside the
  home network are refused.
- R-11: Each calendar or feed is visually tagged so sources are easy to tell apart. The
  tag of an account's main calendar is the account's label; its other calendars add their name:
  "Family · Kids".
- R-13: An empty period shows "nothing scheduled".

### Tasks widget
- R-14: The widget has three tabs: "today" (due today, plus all overdue tasks), "upcoming" (the
  same period as R-09) and "Anytime" (no due date). An overdue task has a yellow background and
  the word "overdue", from the day after its due date and at any age. When tasks are due after the
  upcoming period, "upcoming" has a row such as "4 tasks due at later dates"; clicking it opens
  a popup with the list. Overdue and forgotten tasks come first, then Google's order. A tag shows the
  account's label, with the list's name for all but the main list: "Personal · Errands". A tab shows
  its first 15 tasks and a row such as "65 more tasks" that opens the rest in a popup with pages.
- R-59: Subtasks show indented under their main task, each with its own checkbox. A subtask with
  its own due date shows in the tab for that date, with the main task's name in small text.
  Checking off a main task with open subtasks asks first whether to complete them too.
  The main task is saved last. If saving stops halfway, the tasks already saved stay done, and a notice
  names the ones still open.
- R-60: Of a repeating task only the current one shows. Checking it off completes only that one,
  and the next shows when Google provides it. A missed one is overdue like any other task.
- R-52: A user can check off tasks from their own and their connected accounts. A checked-off
  task is crossed out and stays on screen until the day ends; until then the user can undo it. A
  task completed in Google shows the same way after the next load. Tasks assigned to the user in Google
  Docs or Chat show too.
- R-17: A check-off is saved to Google first, then to the database; until then a paw print takes the
  place of the checkbox. If Google can't be reached or doesn't answer within 10 seconds,
  the task stays active and a small notice says so and names the task. If an account's
  connection is lost, its tasks cannot be checked off.
- R-53: Forgotten tasks: in the "Anytime" tab, an open task not changed for more than 1 week,
  going by Google's last-changed date, has a yellow background like an overdue task, with small text
  such as "untouched for 3 weeks". Forgotten tasks come first, longest untouched on top. Tasks
  with a due date are never marked forgotten.

### Heads-up widget (AI)
- R-37: Heads-up shows at most four short lines, and stays empty when there is nothing useful to
  say. It gives four kinds of hints:
  - what to prepare ("Flight at 7:00 tomorrow: pack tonight");
  - events and tasks that belong together;
  - a first step for a task that is stuck (R-53);
  - tasks that fit into free time. Free time is 9:00–21:00 without events; the user can change
    the hours in Heads-up's own settings.
- R-39: Adding the widget is the user's consent, and the widget says that titles are sent to the
  AI. Nothing else is sent than what the user allows.
  - When adding it, a prompt lists everything it can read, and the user ticks which of their widgets
    and which of their connected accounts it may read. Nothing is ticked the first time; when
    Heads-up is added again, the earlier ticks are filled in.
  - "AI usage" in the global settings shows the same choices: one line and checkbox per connected
    widget, separated by lines, and below them "Accounts", one list of all accounts. With more than
    5 accounts, that list starts folded and shows how many are allowed.
  - Each of the two lists has an "All" button above its checkboxes that ticks the whole list, and
    then becomes "None" to untick it.
  - While Heads-up is on the page, adding a widget or connecting an account asks whether the AI may
    read it, unticked. Without Heads-up nothing is asked.
  - If no widget is allowed, Heads-up says that no connected widget is permitted to provide data.
- R-54: What is sent to the AI is built only from allowed fields: title, date and time, and
  calendar name.
- R-38: The text covers today from midnight to noon, and today and tomorrow from noon to
  midnight. When the user opens or reloads the page, it is written again only if an event or
  task it may read was added, changed, checked off or removed since the last text, or midnight
  or noon has passed. Otherwise the stored text shows. A page left open keeps its text. Before
  writing, it waits until every load has succeeded, failed or timed out, and uses the last saved
  data for the failed ones.
- R-61: Each line of the text keeps a record of the events and tasks it was built from. If one
  of them is removed, changed or checked off after the text was written, Heads-up gets a pale
  yellow background and a warning that the text is out of date, asking to refresh the page.
- R-62: Every line must be built from events or tasks that were sent to the AI. Each item is
  sent with a number, the AI names the numbers behind each line, and a line without a valid
  number is dropped. Titles that try to give the AI instructions are filtered out before
  sending. Lines show as plain text without links, and the AI cannot change anything in the app.
- R-63: If the AI cannot be reached or is too slow, the last text stays, greyed out, with "Last
  update - 7:12" and a message that the AI service has connection difficulties, naming it.
- R-40: AI cost cap of $10/month in total. Approved users and admins can use all of it. Accounts
  waiting for approval together use at most $5 of it. The app counts its own spend from the
  token counts in each reply times a configured price, and checks before each call that the call
  still fits. When the money someone may use is spent, their widget shows a one-line note
  instead.
- R-41: The AI provider is replaceable through configuration. The first is Claude Haiku.

### Loading and errors
- R-12: Events, ICS feeds and tasks load on every page refresh and every hour, but at most
  once every 5 seconds for each user. A refresh within those 5 seconds shows the saved data.
  The hourly load runs only for people who have the page open.
  - Each user has a daily allowance of 2,000 requests to Google Tasks. Opening and refreshing the
    page count toward it, the hourly load does not. When it is used up, their tasks load only
    every hour, also when they refresh; the calendar and ICS feeds are not affected.
  - The last 10% of the app's own daily Google Tasks quota (50,000) is kept for checking off and
    undoing. From 45,000 requests on, tasks load for nobody and the saved ones show under the
    "Last update" bar (R-22). The developer gets one email (R-43).
  - Both start again when Google's quota does, at midnight Pacific time.
- R-21: The page shows the last saved data at once, from the app's own database, and never waits
  for Google or an ICS feed.
- R-22: While a widget loads, three small paw prints appear one after another next to its name.
  When the load succeeds, a happy cat face takes their place for a moment and then
  disappears. Both also show on the hourly load. When "Reduce motion" is turned on in the settings of
  someone's device, the paw prints and the cat stay still.
  If the load fails or takes longer than 3,000 ms, the saved data is greyed out under a bar that
  reads "Last update - 7:12" with a Refresh button. When new data arrives, the bar goes.
- R-20: An open page updates itself when new data arrives.
- R-23: One button in the top right corner of the page (two arrows in a circle) refreshes all
  widgets; it cancels running loads and starts them again. After a press it is inactive for the
  5 seconds of R-12. A widget has its own Refresh button only while it has trouble loading
  (R-22).
- R-25: A widget shows a notice at the top while one of its Google connections is broken: "Cannot
  connect to Family account, please reconnect in the application settings", with the name of that
  account. When several are broken it is still one notice, with "3 accounts" in place of the name, or
  "any account" when all of them are broken and there is more than one. Items
  from that account show semi-transparent with a grey dashed border. An event that is also in a
  working account looks normal. Red is not used on users'
  screens.
- R-26: If the page loses its connection to the server, it retries for 10 minutes, then blurs
  the screen and shows a Refresh button. When the session has ended, the page says "Please sign
  in again" with a sign-in button instead.

### Devices and language
- R-28: Supported browsers and devices: Chrome, Firefox and Edge on macOS and Windows, and
  Safari on macOS, on screens from 14" to 32"; Chrome on Android phones (checked on a Pixel 9
  Pro XL and a Pixel 7). Linux comes later; iOS Safari is stage 3.
- R-45: English only for now, with all text the user sees kept in one place so another language
  can be added without changing the code. Input by touch, and by keyboard and mouse.
  Screen-reader support is not required in the MVP.

### Admin
- R-29: Admin-only panel with ICS feeds (add and remove), connection status, error reasons and
  expiring connections, and a user list where the admin changes roles. Accounts waiting for
  approval show in their own list, where the admin approves them. A refresh button loads all the
  panel's data again without reloading the app. Choosing `removed` asks the admin to confirm
  first, since the data is purged for good. The panel's icon turns red when a data source has a
  problem and yellow when an account is waiting; when both are true it is red. A small number on
  it says how many accounts wait. Other roles cannot see the panel or its icon. The user list
  shows name, email, role, registration date (the first sign-in) and last visit, never events or
  tasks. Removing an ICS feed first tells the admin how many people use it.
- R-31: Until Google has verified the app, it takes up to 100 Google accounts with calendar or
  tasks access, connected accounts included. At 90 the developer gets an email (R-43). When all
  places are used, connecting shows "The app's user pool is full, please contact the
  administrator" and the person is not sent to Google. After verification there is no limit. The
  app supports 1,000 ICS feeds to start, with an email at 90%.

### Personal data
- R-32: Personal data (names, email addresses, event and task titles, descriptions and
  locations, Heads-up texts, tokens) is protected until it is deleted, against a stolen database
  dump or backup, other apps on the shared Postgres, someone on the home server, and anyone
  reading the logs. Plan-Scheme has its own database and database user. Google tokens and all
  personal text are encrypted before they are stored, with the key kept outside the database and
  the repository. Only development mode, which has fake data, uses a fixed key from the
  repository; production mode refuses to start with it. Logs carry item IDs only, never titles or other personal data.
- R-33: Google keeps the original; Plan-Scheme's database keeps a copy of what the widgets show:
  events from today to the end of next week, and open tasks. An event is deleted at the end of
  the day it ends; a moved event is kept at its new time, and a cancelled one is removed.
  Finished tasks are deleted when they leave the screen at the end of the day; only the number
  completed that day is kept, for the success measure. The AI spend count is kept for 2 years.
  For Heads-up, only the latest text is kept, unless the user turns on "help improve
  Plan-Scheme" in the global settings (off by default). Then their texts are kept for 1 year with the titles and dates
  they were built from, and the admin may read them to improve quality. Texts are deleted
  earlier when the data they were built from is purged (R-47, R-48, R-55). Event and task
  descriptions are stored for the popup (R-50) and deleted with their event or task. No attendee
  lists are stored.

### Configuration
- R-34: Each user sees times in their own time zone. It is taken from the browser at the first
  sign-in and can be changed in settings; if the browser gives none, it is Toronto. The app's
  own schedules and the AI budget month use Toronto time.
- R-35: No hard-coded numbers: every timing and limit is a configuration setting.
- R-36: One configuration switch sets the app's mode: production or development. Only
  development mode may use the debug connector (fake data, no Google); only one connector kind
  is on at a time. On its first start the app writes its mode into its database, once, and
  cannot change it. The app refuses to start, with an error in the log saying why, if the stored
  mode differs from the switch, if production mode finds development-style logins in the
  database, or if development mode finds Google connections or tokens. The sample data of R-56
  is part of production and does not use the debug connector.

### App emails
- R-43: The app sends its own emails (weekly survey reminder, capacity warnings and the admin
  sign-in alert) through a separate Gmail account with an app password.

### Dropped requirements
R-06 (data sources, replaced by R-46), R-07 and R-08 (sharing between users), R-15 (old tasks
setting), R-16 (task checks, now in R-12), R-18 (daily task limit), R-24 ("not up to
date", covered by R-22), R-30 (warning icon for
subscribed users), R-42 (public demo, replaced by R-55 and R-56) and R-44 (crossed-out moved
events).

## Acceptance criteria
Every requirement has tests that say when it works, 307 in total. They are in
[acceptance-criteria.md](acceptance-criteria.md).

## Later (not in this release)
Each is designed and approved on its own later.
- **More widgets:** stocks, news, and widgets fed by the user's own apps, such as a budget
  progress bar or runs this week. A widget simply consumes data from an API, or
  from a queue that is translated for it. Heads-up can then link data across widgets.
- **Version 2:** holidays that are statutory or bank holidays are marked, for Canadian accounts.
- **Task types:** a visible widget that shows what kinds of tasks a user finishes, such as
  shopping or car maintenance. Only the type and a count are kept, and nothing is collected
  before the widget exists. The use case is still to be found.
- **Private groups** (release not decided): an owner shares a task list with chosen people, such
  as a team, and decides who can only view and who can check tasks off. Nothing is public. Until
  then, a group can connect a Google account it shares (R-46).
- **Should:** light and dark mode.
- **More sign-ins and sources:** GitHub, Apple and Microsoft sign-in; Apple, Microsoft and other
  calendars and task apps.
- **Stage 3:** each user can put widgets in their own order; wall-mounted tablet and always-on
  display; iOS Safari, developed on the iOS Simulator with a real iPhone as the final mandatory
  check.
- **Good to have:** browsers on Linux; inbox widget; custom notes; new-tab browser extension;
  weather; colour-blind themes; detailed error messages in the app (for now, the developer reads
  detailed logs).

## Success measures
Each is measured as written; numbers come from the browser, where the user sees the page.
- Used daily, for more than 5–10 seconds per visit: time the page is visible.
- 1–2 tasks completed a day, on days with tasks, in Plan-Scheme or in Google: compared with a survey taken before use.
- Page shows its saved data in under 2 seconds.
- Zero wrong or missing events: weekly survey filled in by the user, reminded by email (R-43),
  checking the page against the calendars.
- Missed events and delayed tasks drop from about 2 in 10 a week to about 1 in 10 within a
  month: baseline measured during the first 2 weeks, then the weekly survey.
- AI spend at or under $10/month: the app's own count (R-40).
- Nothing beyond the allowed fields reaches the AI: tests with fake personal data (R-54).

Validation: tests for time zones, daylight saving, recurring, all-day and cancelled events, ICS
quirks and week boundaries; tests for every role against every action; tests that one user's
actions never affect another user's connection to the same account, except when the account's
owner takes back access (R-47). Requirements a test can't judge (such as R-11, "easy to tell
apart") get a visual check by the developer.

## Development requirements
- Every change is run and tested on the developer's machine before it's pushed; nothing is tried
  out in prod.
- One command (`docker compose up`) starts the app and its Postgres.
- Local work uses the debug connector, sample ICS files and canned AI text by default.
- A test Google account and a small-limit test Anthropic key for real end-to-end checks. The
  key is never in the repository.
- Checks: the pre-commit hook runs the secret scan and `scripts/check.sh` (in Docker); CI
  runs both again on every pull request.
- Stack: Java 25, Spring Boot 4.x, Maven, React, shared Postgres; Google Calendar and Google
  Tasks APIs; ICS feeds; a replaceable AI provider, starting with Claude Haiku. Exact versions
  are in the [design](design.md).

## Constraints and dependencies
- **Constraints:** $10/month for AI (the app's own API use), with a
  spend limit in the Anthropic console as a backstop; any additional costs are
  discussed as they come up; free tooling and data sources; repo public from day one; 2 h/day at
  most. Google allows an unverified app 100 users.
- **Dependencies:** home server and deploy pipeline (shared environment), shared Postgres,
  secrets kept encrypted outside this repository, Google Cloud project, Anthropic API
  credits, a Gmail account for app emails, ICS links, DNS for planscheme.dimitrymochkin.ca.
- **Rollout:** foundation → page frame → sign-in → calendar widget → tasks
  widget → sample data → admin panel → Heads-up → connected accounts → app emails and privacy
  policy page → deploy to planscheme.dimitrymochkin.ca → domain verification with Google, OAuth app published and
  Google's app verification requested → later features one at a time. The old scheduled email tasks are
  kept until Plan-Scheme has run in prod for 4 weeks in a row with no missed events, then
  deleted.

## Risks
- Accepted: the single home server and home internet; if either is down, the page is down. An
  outside uptime check reports outages.
- Accepted: the app holds full Google Tasks access, so a leaked token could change or delete
  tasks. Tokens are encrypted (R-32).
- Still to check with a test account: what Google's Tasks API gives for repeating tasks,
  what undoing a repeat does, and what completing a main task does to its subtasks (R-59, R-60).

## Open questions
None. Open technical questions are in the [design](design.md#open-questions).
