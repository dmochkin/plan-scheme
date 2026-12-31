# Acceptance criteria: Plan-Scheme

How we know that each requirement in the [PRD](prd.md) works.
307 tests, each named after its requirement: R-14.2 is the second test of R-14. Tests about time use
a fake clock, and tests about sources and the AI use fake ones, unless a test says otherwise.

## Sign-in, roles and new accounts

### R-01 Sign-in and session
- R-01.1 Given a Google account Plan-Scheme has never seen, when the person signs in, then an
  account is created as waiting_approval and they see the app on sample data.
- R-01.2 Given an existing account, when the person signs in again, then no second account is
  created.
- R-01.3 Given an existing user or admin, when the person signs in, then they see
  their own page.
- R-01.4 Given someone who is not signed in, when they ask the server directly for any user's
  page or data, then the server refuses.
- R-01.5 Given a waiting person with the page open, when an admin approves them, then they are a
  user from their next click or refresh and the warning is gone.
- R-01.6 Given a sign-in that is cancelled or fails at Google, when the person comes back to
  Plan-Scheme, then they are on the sign-in page, not signed in, and no account is created.
- R-01.7 Given a last visit 364 days ago, when the person opens the page, then they are still
  signed in and the 365 days start again.
- R-01.8 Given a last visit 366 days ago, when the person opens the page, then they must sign in.
- R-01.9 Given a person signed in on two devices, when they press "sign out everywhere", then
  both devices must sign in at their next request.
- R-01.10 Given an account set to admin in the database, when it signs in, then it can open the
  admin panel.
- R-01.11 Given an account whose email address changed at Google, when it signs in, then it is
  the same Plan-Scheme account.
- R-01.12 Given a page that is left open for more than 365 days, then the person is still signed in.

### R-02 Login log
- R-02.1 Given a successful sign-in, then one entry has the user ID, email, sign-in type, success,
  role at that moment, IP address and time.
- R-02.2 Given a sign-in by a waiting or disabled account, then its entry says success, with that
  role.
- R-02.3 Given a failed sign-in by an unknown person, then its entry has failure, the reason, IP
  address and time, with user ID and email empty.
- R-02.4 Given a sign-in refused by the 20-an-hour limit, then its entry says failure with that
  reason.
- R-02.5 Given entries 364 and 366 days old, when the daily clean-up runs, then only the older
  one is deleted.

### R-03 Roles
- R-03.1 Given a user, when they ask the server directly for another user's data, or for the
  admin panel, then the server refuses.
- R-03.2 Given a user, then no link or icon of the admin panel shows.
- R-03.3 Given an admin, when they change a waiting account, a user or a disabled account to
  user, disabled or removed, then the new role is saved and applies to a signed-in person at their next click
  or refresh.
- R-03.4 Given an admin, when they try to change an admin (themselves included) or to make someone
  an admin, then the server refuses.
- R-03.5 Given an account that gets disabled, then its Google data and tokens are deleted, and
  the person sees only "Temporarily disabled, please contact administrator."
- R-03.6 Given a disabled account that an admin enables again, then the person must grant Google
  access again before their data shows.
- R-03.7 Given two users who connected the same Google account, when one is disabled or removed,
  then the other's connection and data keep working.
- R-03.8 Given an account that gets removed, then its data is deleted and only its Google account
  ID is kept; their email is wiped from the login log.
- R-03.9 Given a removed person, when they sign in again, then they are waiting_approval with
  none of their old data.

### R-04 Google access
- R-04.1 Given a first sign-in, then Google asks only for name and email.
- R-04.2 Given a newly approved user, when they add their first calendar or tasks widget, then
  they are asked for calendar and tasks access, and none of that data was stored before.
- R-04.3 Given that request, then it asks for calendars read-only and for tasks in full.
- R-04.4 Given a user who refuses or closes the request, then their page works with ICS feeds
  only, and they are not asked again except from settings.
- R-04.5 Given a user who refused, when they grant access in settings, then their events and tasks
  load.
- R-04.6 Given a user who allows only calendars or only tasks, then the allowed widget shows its
  data and the other shows a "connect" note.

### R-05 Sign-in limits
- R-05.1 Given 19 attempts by inactive accounts from one IP address since the hour started, when a 20th comes, then it
  goes through.
- R-05.2 Given 20 such attempts, when a 21st comes from the same IP address, then that person is told the server is busy
  and to try again later, and no account is created.
- R-05.3 Given a first attempt at 10:00 and the limit reached, when someone tries at 11:00, then it
  goes through and a new hour starts.
- R-05.4 Given the limit is reached, when an admin or user signs in, then it goes through and
  does not count.
- R-05.5 Given a waiting or disabled person who is signed in, when they reload the page, then it does not
  count as an attempt.
- R-05.6 Given an admin with 200 sign-ins in an hour, when they sign in once more, then the sign-in
  goes through and the developer gets one alert email, and no second one within
  the hour.
- R-05.7 Given one IP address at its limit, when a new person signs in from another address, then
  it goes through.
- R-05.8 Given 200 attempts by inactive accounts across the app in an hour, when another comes from
  any address, then that person is told the server is busy.
- R-05.9 Given 20 sign-ins cancelled at Google from one IP address within the hour, when a new person signs
  in from it, then they are told the server is busy.
- R-05.10 Given 20 attempts by inactive accounts from different IPv6 addresses with the same first half, when
  another comes from a new address with that first half, then that person is told the server is busy; from
  an address with another first half, it goes through.

### R-55 Accounts waiting for approval
The tests use a waiting time of 24 hours unless they say otherwise.
- R-55.1 Given a waiting account 23 hours 59 minutes after its first sign-in, then it still works.
- R-55.2 Given a waiting account 24 hours after its first sign-in, then the account and all its data
  are deleted, and at the next click or refresh the person is on the sign-in page. Their email
  is wiped from the login log.
- R-55.8 Given the app set as verified by Google, then the waiting time is 7 days.
- R-55.3 Given a waiting account, when it signs in again or visits, then its 24 hours do not start
  again.
- R-55.4 Given a waiting person, then a warning at the top shows the time left, in days, then hours on
  the last day and minutes in the last hour, and says to contact the administrator at the app's Gmail address.
- R-55.5 Given an account approved within the 24 hours, when the 24 hours pass, then nothing is
  deleted.
- R-55.6 Given a deleted account, when the person signs in again, then they start from nothing with
  a new 24 hours.
- R-55.7 Given a waiting account that an admin disables, when the 24 hours pass, then it stays
  disabled, so signing in again does not let the person back in.

### R-56 Sample data
- R-56.1 Given a waiting person who added all three widgets, then they show sample events, tasks and
  a Heads-up text, all labelled as sample, and no call goes to Google Calendar, Google Tasks or the AI.
- R-56.2 Given the setting for connecting is off, when a waiting account asks the server directly to
  connect a Google account, then the server refuses.
- R-56.3 Given the setting is on, when a waiting person connects their calendars and tasks, then
  they see their own data and no sample data.
- R-56.6 Given a waiting person, then the page explains why it shows sample data.
- R-56.4 Given a newly approved user, then no sample data shows any more.
- R-56.5 Given a waiting person, when they check off a sample task, then it is crossed out, stays on
  screen and can be undone, and still shows that way after a refresh.
- R-56.7 Given sample data, when a day passes, then the sample dated "tomorrow" is still dated tomorrow.
- R-56.8 Given a sample event, when a waiting person opens its popup and clicks the button, then it says "This is
  sample data" and nothing opens.
- R-56.9 Given a sample hint about a sample task, when the person checks that task off, then the hint is gone and no
  warning shows; when they undo it, then the hint is back.
- R-56.10 Given a waiting person with all three widgets, when an admin approves them, then the widgets stay, the
  samples are gone, and the calendar and tasks widgets show "Connect Google"; Google asks for access only
  after they press it.
- R-56.11 Given a waiting person who picked an ICS feed, then its events show with the feed's own tag, next to
  events whose tags start with "Sample".

### R-29 Waiting list
- R-29.1 Given waiting accounts in the database, when an admin opens the panel, then all of them are
  in the "waiting approval" list.
- R-29.2 Given an open panel, when someone new signs in and the admin presses refresh, then the
  person shows in the list without the app reloading.
- R-29.4 Given at least one waiting account, then the panel's icon is yellow; given none, it is not.
- R-29.3 Given the list, when the admin approves an account, then it becomes a user and leaves the
  list.

## Connected accounts

### R-46 Connecting accounts
- R-46.1 Given an approved user, when they connect another Google account and allow access, then its
  calendars and tasks show next to their own.
- R-46.2 Given a user with 9 connected accounts, when they connect a 10th, then it works;
  their own account does not count.
- R-46.3 Given a user with 10 connected accounts, when they try to connect one more, in settings or
  by asking the server directly, then it is refused with the reason.
- R-46.4 Given a waiting account, when it asks the server directly to connect another account, then
  the server refuses.
- R-46.5 Given two users who connect the same account, then each has their own connection.
- R-46.6 Given a user who connects an account they already have, then no second connection is made.
- R-46.7 Given a sign-in at Google that is cancelled or fails, then nothing is connected.
- R-46.8 Given a connected account that signs in to Plan-Scheme itself, then it is a new
  waiting_approval account and sees nothing of the user who connected it.
- R-46.9 Given a connected account whose email changed at Google, then it is still the same
  connection.
- R-46.11 Given an account with the label "Family", then the widgets show "Family", and the filter and
  settings show its email address too.
- R-46.12 Given an account without a label, then the widgets show its email address.
- R-46.10 Given a waiting account, when it picks an ICS feed, then the feed's events show next to
  the sample events, and only the sample events are labelled as sample.
- R-46.13 Given a working and a broken account, then the settings show the status of each, and only the
  broken one has "Connect again".
- R-46.14 Given a user back from the sign-in at Google, while the account connects, then its button reads
  "Connecting" with the paw prints and can't be pressed; after success the success animation shows
  next to the account's status, and after a failure the button is back with a message why.

### R-47 Disconnecting
- R-47.1 Given a user who disconnects a connected account, then its events and tasks are gone from
  their page and their stored data from it is deleted.
- R-47.2 Given two users who connected the same account, when one disconnects it, then the other's
  connection and data keep working, and access is not cancelled at Google.
- R-47.3 Given the last user of an account, when they disconnect it, then access is cancelled at
  Google.
- R-47.4 Given a person who takes back access to the account they sign in with, then it and its data
  are removed from every user who connected it, and access is cancelled at Google.
- R-47.5 Given that person, then they stay signed in and their other connected accounts keep
  working.
- R-47.6 Given Google cannot be reached to cancel access, then the data is still deleted here and
  cancelling is tried again.
- R-47.7 Given a connected account, when the user presses "Disconnect", then nothing is deleted until
  they confirm.

### R-48 Access revoked at Google
- R-48.1 Given Google answers that access was revoked, when the app next loads that account, then its
  data is deleted for the user whose connection it was, and they get the notice (R-57).
- R-48.2 Given Google is down, slow or answers with a temporary error, then no data is deleted and
  the saved data stays on the page.
- R-48.3 Given a revoked account, when the user connects it again, then its data loads again.

### R-57 Notice
- R-57.1 Given an account removed by its owner, when another user who had it opens or refreshes the
  page, then a notice at the top names the account that was removed.
- R-57.2 Given an ICS feed an admin removed, when a user who had picked it opens or refreshes the
  page, then a notice names the feed.
- R-57.3 Given a notice that was not closed, when the page is opened again, then it still shows;
  once closed with the [x], it never shows again.
- R-57.5 Given access revoked at Google for an account several users connected, when each of them
  next loads the page, then each gets the notice with a "connect again" link.
- R-57.4 Given a user who disconnects an account themselves, then they get no notice.

## Widgets and calendar

### R-49 Choosing widgets
- R-49.1 Given a user or waiting person with no widgets, then the page shows only the "Widgets" button and
  the notice to click it.
- R-49.2 Given that page, when the user adds a widget, then it shows, the notice is gone and the
  "Widgets" button is in the same spot.
- R-49.3 Given a user who added widgets, when they sign in on another device, then the same widgets
  show.
- R-49.4 Given a widget already on the page, when the user opens the "Widgets" window, then it offers
  "Remove" for it, not "Add".
- R-49.5 Given a widget on the page, when the user removes it in the "Widgets" window, then it is gone
  from the page; the widget itself has no remove button.
- R-49.6 Given an approved user without Google access, when they add their first calendar or tasks
  widget, then they are asked for access, and not before.
- R-49.7 Given a waiting person, when they add a widget, then it shows sample data and says why, and
  Google is not asked for access.
- R-49.8 Given a widget added for the first time, then its own settings have their defaults.
- R-49.9 Given a user who changed Heads-up's free time to 8:00-18:00, when they remove Heads-up and add
  it again, then it is still 8:00-18:00.
- R-49.10 Given a widget that is not on the page, then its settings are not offered.

### R-50 Popup
- R-50.1 Given an event or task, when the user clicks it, then a popup shows its title, date and time,
  calendar or task list, location and description.
- R-50.2 Given the popup of a Google event or task, when the user presses the button, then that item
  opens in Google in a new tab.
- R-50.3 Given an ICS event with no link, then the button is greyed out, and clicking it shows a small
  message that says why.
- R-50.6 Given a description with HTML or script in it, then no script runs and the text is readable.
- R-50.7 Given a description, then it never appears in what is sent to the AI or in the logs.
- R-50.4 Given an open popup, when the user closes it, then the page is as it was.
- R-50.5 Given a task, when the user clicks its checkbox, then it is checked off and no popup opens.

### R-19 Failing separately
- R-19.1 Given one widget whose source fails, then the other widgets load and work.

### R-27 Layout
- R-27.1 Given a desktop with all three widgets, then Heads-up is on top, with calendar and tasks side
  by side below it.
- R-27.2 Given a phone, then the order is Heads-up, calendar, tasks.
- R-27.3 Given widgets added in any order, then each is in its fixed place.

### R-09 Today and upcoming
- R-09.1 Given Sunday, December 20, 2026, when the user opens upcoming, then it shows the rest of that
  day and December 21-27.
- R-09.2 Given Monday, December 21, 2026, then upcoming shows December 21 to January 3.
- R-09.3 Given a user whose week starts on Sunday, then upcoming follows that week.
- R-09.4 Given a day with all-day and timed events, then the all-day ones come first and the others
  are in order of time.
- R-09.5 Given an event that ended earlier today, then it is not in upcoming.
- R-09.6 Given the 12-hour setting, then 19:00 shows as 7:00 PM.
- R-09.7 Given an event from 22:00 to 02:00, then it shows on both days in "today" with its range.
- R-09.8 Given an event from Tuesday to Thursday, when it is Wednesday, then "today" shows it with
  the range, and upcoming lists it under each day left.

### R-58 Duplicates and holidays
- R-58.1 Given the same event in two calendars, then it shows once, with both tags.
- R-58.2 Given that event, when one of the calendars is hidden, then it still shows, with one tag.
- R-58.3 Given two different events with the same title and time, then both show.
- R-58.4 Given the same holiday in three Google holiday calendars or feeds marked as holidays, also
  with different spellings, then it shows once, without a tag.
- R-58.6 Given a "Thanksgiving" a person added to their own calendar, then it shows as a normal event
  with its tag, next to the holiday.
- R-58.7 Given these holidays from several holiday calendars, then each day shows only what is after the arrow:
  - December 24: "Christmas Eve" four times -> "Christmas Eve"
  - December 25: "Christmas Day" twice, "Christmas Day (regional holiday)" twice -> "Christmas Day"
  - December 26: "Boxing Day", "Boxing Day / Christmas Holiday..." twice -> "Boxing Day"
  - December 31: "New Year's Eve" four times, with both kinds of apostrophe, and "Substitute Holiday
    for New Year..." -> "New Year's Eve" and the substitute holiday
  - January 1: "New Year's Day" three times, "New Year's Day (regional holiday)" twice -> "New Year's
    Day"
  - January 7: "Orthodox Christmas Day" three times -> "Orthodox Christmas Day"
- R-58.8 Given a "Friendsmas" a person added, then it shows as a normal event with its tag.
- R-58.9 Given the same holiday name on two different days, then it shows on both days.
- R-58.5 Given an event called "Thanksgiving dinner", then it is a normal event with its tag.

### R-64 Invitations
- R-64.1 Given an invitation accepted in "Family" and declined in "Personal", then it shows once, tagged
  "Family: yes" and "Personal: no".
- R-64.2 Given an invitation answered with maybe, and one not answered, then their tags say "maybe" and "no
  answer".
- R-64.3 Given an event without guests, then its tag shows no answer.
- R-64.4 Given an invitation declined in every calendar it is in, then it shows, paler; given one accepted in
  one of them, then it looks normal.
- R-64.5 Given a working location, a birthday, focus time and "out of office" in Google, then all but the
  working location show.
- R-64.6 Given an invitation in 11 calendars with 8 yes, 1 maybe and 2 not answered, then the widget shows "11
  calendars: 8 yes, 1 maybe, 2 no answer" in place of the tags, and the popup lists all 11 with their
  tags and answers; given an event without guests in 11 calendars, then the line says "11 calendars".
- R-64.7 Given an event in 3 calendars, then it shows the line; when the user hides one of them, then it shows
  the two tags again.

### R-51 Choosing calendars
- R-51.1 Given an account with three calendars, when the user hides one, then its events are gone and
  the filter button has its modified look.
- R-51.2 Given all calendars show, then the filter button has its normal look.
- R-51.3 Given two users with the same account connected, when one hides a calendar, then the other
  still sees it.
- R-51.5 Given a calendar widget whose load failed, then the filter button is not there; once it loads
  again, the button is back with the same calendars hidden.
- R-51.4 Given a new calendar made in Google, when the app next loads, then its events show
  and it is ticked in the filter.
- R-51.6 Given more than 5 accounts, then the filter shows one line per account with how many of its
  calendars show, and opens to its calendars; with 5 or fewer they start open.

### R-10 ICS feeds
- R-10.1 Given an admin, when they add a feed, then every user can pick it.
- R-10.2 Given a user or waiting person, when they ask the server directly to add or remove a feed,
  then the server refuses.
- R-10.3 Given a feed one user picked, then it does not show for users who did not pick it.
- R-10.4 Given an address that is not a working ICS feed, when an admin adds it, then it is refused
  with the reason.
- R-10.5 Given a feed address inside the home network, or one that redirects there, then it is refused and
  nothing at that address is contacted.
- R-10.6 Given two people who picked the same feed, when both refresh at the same moment, then the feed is
  downloaded once and both see its events.

### R-11 Telling sources apart
- R-11.1 Given events from several calendars and feeds, then each shows its source's tag (checked by
  eye).
- R-11.2 Given an account "Family" with a main calendar and one named "Kids", then their events are
  tagged "Family" and "Family · Kids".

### R-13 Empty
- R-13.1 Given a period with no events, then it shows "nothing scheduled".
- R-13.2 Given events that are all in hidden calendars, then it shows "nothing scheduled" and the
  filter button has its modified look.

## Tasks

### R-14 Tabs
- R-14.1 Given a task due today, then it is in "today", without a yellow background.
- R-14.2 Given a task due yesterday or a year ago, then it is in "today" with a yellow background and the
  word "overdue".
- R-14.3 Given a task due today, when midnight passes and the page loads, then it is overdue.
- R-14.4 Given a task due in the rest of this week or next week, then it is in "upcoming".
- R-14.5 Given a task with no due date, then it is only in "Anytime".
- R-14.6 Given 4 tasks due after next week, then "upcoming" has a row "4 tasks due at later dates",
  and clicking it opens a popup that lists them with their dates.
- R-14.7 Given no tasks due after next week, then the row is not there.
- R-14.8 Given two overdue tasks and two due today, then the longest overdue is on top, and those due today
  follow in Google's order; when one is checked off, then it stays in its place.
- R-14.9 Given 80 tasks in a tab, then it shows 15 and a row "65 more tasks"; clicking it opens a popup with the
  rest in pages that fit the screen, where tasks can be checked off. Given 15 tasks, then there is no row.
- R-14.10 Given a task in the main list of "Personal" and one in its list "Errands", then their tags are
  "Personal" and "Personal · Errands".

### R-59 Subtasks
- R-59.1 Given a main task with two subtasks without due dates, then they show indented under it,
  each with its own checkbox.
- R-59.2 Given a subtask due today whose main task is due next week, then the subtask is in "today"
  with the main task's name in small text.
- R-59.3 Given a subtask that is checked off, then the main task stays open.
- R-59.4 Given a main task with 2 open subtasks, when the user checks it off, then they are asked "2
  subtasks are still open. Complete them too?" before anything is saved.
- R-59.5 Given a main task whose subtasks are all done, when it is checked off, then nothing is asked.
- R-59.6 Given a main task with 2 open subtasks, when the user completes all and Google can't be reached after
  the first subtask is saved, then that one stays crossed out, the other subtask and the main task are open, and
  a notice names both.

### R-60 Repeating tasks
- R-60.1 Given a task that repeats every Tuesday, then only the current one shows.
- R-60.2 Given that task, when it is checked off, then only that one is completed, and the next shows
  after Google provides it.
- R-60.3 Given last Tuesday's was missed, then it shows as overdue.

### R-52 Checking off
- R-52.1 Given an open task from the user's own or a connected account, when they check it off, then
  it is completed in Google, crossed out, and stays on screen.
- R-52.2 Given a task checked off today, when the user undoes it, then it is open again in Google and
  on the page.
- R-52.3 Given a task checked off yesterday, when the page loads after midnight, then it is gone.
- R-52.4 Given a task completed in Google, when the app next loads, then it is crossed out until the
  day ends.
- R-52.5 Given a task assigned to the user in Google Docs, then it shows like any other task.

### R-17 Saving
- R-17.1 Given Google can't be reached, when the user checks a task off, then the task stays active
  and a small notice names it and says Google could not be reached.
- R-17.2 Given the same when undoing, then the task stays crossed out and the notice shows.
- R-17.3 Given an account whose connection is lost, then its tasks can't be checked off.
- R-17.4 Given Google saved the check-off but its answer got lost, when the app next loads, then the
  task is crossed out, as in Google.
- R-17.5 Given a task deleted in Google since the last load, when the user checks it off, then it
  disappears from the page and a notice says why.
- R-17.6 Given a check-off that Google has not answered yet, then a paw print shows in place of the checkbox
  and the task is not crossed out.
- R-17.7 Given Google does not answer within 10 seconds, then the task is open again and the notice names it.

### R-53 Forgotten tasks
- R-53.1 Given an "Anytime" task last changed 7 days ago, then it is not marked; at 8 days it has a
  yellow background and "untouched for 1 week".
- R-53.2 Given several forgotten tasks, then the longest untouched is on top and all are above the
  other tasks.
- R-53.3 Given a forgotten task that is changed in Google, when the app next loads, then it is no
  longer marked.
- R-53.4 Given a task with a due date, then it is never marked as forgotten.

## Heads-up

### R-37 What it says
- R-37.1 Given an AI answer with more than four lines, then only four show.
- R-37.2 Given nothing useful to say, then the widget is empty, without an error.
- R-37.3 Given a day with events 9:00-12:00 and 13:00-21:00, then free time sent to the AI is
  12:00-13:00.
- R-37.4 Given a user who set free time to 8:00-18:00, then that is used.
- R-37.5 Given a set of sample days, then each kind of hint comes up where it should (checked by eye
  with the real AI).

### R-39 Consent
- R-39.1 Given a page with calendar and tasks, when the user adds Heads-up, then they choose with
  checkboxes which widgets it may read, before anything is sent.
- R-39.7 Given a user with several connected accounts, when they add Heads-up, then the prompt also
  lists each account, and nothing from an account they did not tick is sent.
- R-39.2 Given Heads-up on the page, when the user adds a new widget, then they are asked whether the
  AI may read it.
- R-39.3 Given no Heads-up on the page, when the user adds a widget, then nothing is asked.
- R-39.4 Given Heads-up and no allowed widgets, then it says that no connected widget is permitted to
  provide data, and nothing is sent to the AI.
- R-39.5 Given an allowed widget, when the user unticks "allow AI" in the "AI usage" settings, then its data
  is not in the next text sent.
- R-39.6 Given a connected account with "use in AI" off, then nothing from it is sent.
- R-39.8 Given Heads-up on the page, when the user connects another account, then they are asked
  whether the AI may read it, unticked, and nothing from it is sent until they tick it.
- R-39.9 Given the AI prompt or the "AI usage" window, when the user presses "All" above the
  accounts, then every account in the list is ticked and no widget changes; the one above the widgets
  does the same for widgets. An
  account connected later is still asked about.
- R-39.10 Given a user who removed Heads-up, when they add it again, then the prompt shows their earlier
  ticks, an account connected since then is not ticked, and nothing is sent before they confirm.

### R-54 What is sent
- R-54.1 Given events and tasks with fake personal data in every field, then only title, date and
  time, and calendar name are in what is sent.

### R-38 When it is written
- R-38.1 Given nothing changed since the last text, when the user reloads, then the same text shows and
  the AI is not called.
- R-38.2 Given an event or task that was added, changed, checked off or removed since the last text,
  when the user reloads, then a new text is written, also right after the last one.
- R-38.5 Given a change only in a widget or account the AI may not read, when the user reloads, then
  the AI is not called.
- R-38.6 Given nothing changed but midnight or noon passed, when the user reloads, then a new text is
  written.
- R-38.3 Given a page left open for 3 hours, then the AI is not called.
- R-38.7 Given one account that fails to load and a changed event in another, when the user reloads,
  then a new text is written, using the last saved data of the failed account.
- R-38.4 Given 11:59, then the text covers today; given 12:00, then today and tomorrow.

### R-61 Sources
- R-61.1 Given a text, then every line has at least one event or task recorded as its source.
- R-61.2 Given a line built from a task, when that task is removed, changed or checked off, then
  Heads-up has a pale yellow background and a warning that asks to refresh.
- R-61.3 Given that warning, when the user refreshes, then a new text
  is written without the removed task, and the warning is gone.
- R-61.4 Given a removed task that no line was built from, then no warning shows.
- R-61.5 Given an account that is disconnected, revoked or deleted, then saved texts built from it are
  deleted with it.
- R-61.6 Given a user with "help improve Plan-Scheme" on and texts 364 and 366 days old, when the daily
  clean-up runs, then only the older one is deleted, with its sources.
- R-61.7 Given a user with that switch off, when a new text is written, then the one before it is
  deleted.
- R-61.8 Given a new user, then the switch is off, and an admin cannot read their texts.
- R-61.9 Given a user who turns the switch off, then their older texts are deleted.

### R-62 Only real items
- R-62.1 Given an AI answer with a line whose number was not sent, or without a number, then that line
  does not show and the others do.
- R-62.2 Given a title with instructions for the AI from a test list, when the text is written, then
  that title is not in what is sent, and the item still shows in its own widget.
- R-62.3 Given a title such as "Ignore the noise: band practice", then it is sent as normal.
- R-62.4 Given an AI answer with a link or HTML, then it shows as plain text.

### R-63 AI not reachable
- R-63.1 Given the AI is down or too slow, then the last text is greyed out with its time and a message
  that names the AI service.
- R-63.2 Given the AI is down and there is no earlier text, then only the message shows.

### R-40 Cost
- R-40.1 Given $10 spent this month, when anyone reloads, then the AI is not called and a one-line note
  shows.
- R-40.2 Given waiting accounts have spent $5 together, then they get the note and approved users still
  get new texts.
- R-40.3 Given approved users have spent $8, then waiting accounts can use at most the $2 left.
- R-40.4 Given a call that would go over the limit, then it is not made.
- R-40.5 Given a new month in Toronto time, then the count starts at zero.

### R-41 Provider
- R-41.1 Given another provider in the configuration, then Heads-up works without a change to the code
  of the widget.

### R-23 Refresh button
- R-23.1 Given the page, when the user presses the two arrows in the top right corner, then all widgets
  refresh.

## Loading and errors

### R-12 When data is fetched
- R-12.1 Given a last fetch 6 seconds ago, when the user reloads the page, then events, feeds and tasks
  are fetched again.
- R-12.2 Given a last fetch 4 seconds ago, when the user reloads, then nothing is fetched and the saved
  data shows.
- R-12.3 Given a page left open, then data is fetched every hour.
- R-12.4 Given one user who just fetched, when another user reloads, then theirs is fetched.
- R-12.5 Given a user without an open page, when an hour passes, then nothing is fetched for them.
- R-12.6 Given a user whose 2,000 Google Tasks requests are used up, when they refresh, then the saved
  tasks show, Google Tasks is not called, and events and feeds are fetched.
- R-12.7 Given that user with the page open, when an hour passes, then their tasks are fetched.
- R-12.8 Given an hourly load, then it does not count toward the user's 2,000.
- R-12.9 Given that user, when midnight Pacific time passes and they refresh, then their tasks are
  fetched.
- R-12.10 Given 45,000 Google Tasks requests by the whole app that day, when any user refreshes, then
  no tasks are fetched, the saved ones show under the "Last update" bar, and the developer has
  received one email.
- R-12.11 Given the same, when a user checks a task off or undoes it, then it is saved to Google.

### R-21 Saved data first
- R-21.1 Given Google does not answer, when the user opens the page, then the saved data shows at once.

### R-22 Loading and failing
- R-22.1 Given a widget that is loading, then the paw prints show next to its name and its data stays
  readable.
- R-22.2 Given a load that fails, then the data is greyed out under "Last update - 7:12", with the time
  of the last good load and a Refresh button.
- R-22.3 Given a load that takes longer than 3 seconds, then the same shows; when the data still
  arrives, the bar and the grey are gone.
- R-22.5 Given a load that succeeds, then the happy cat face takes the place of the paw prints and is
  gone within 2 seconds; given one that fails, then the cat face does not show.
- R-22.6 Given a device with "Reduce motion" turned on, when a widget loads, then the three paw prints
  show without moving and the cat over Heads-up stays still; when the load succeeds, the happy cat face
  still shows and goes.
- R-22.4 Given a user with the 12-hour clock, then the time in the bar follows it.

### R-20 Open page
- R-20.1 Given an open page, when new data arrives, then it shows without a reload.

### R-23 Refresh button
- R-23.2 Given a press on the top button, then it is inactive for 5 seconds and works again after.
- R-23.3 Given a widget that loads normally, then it has no refresh button of its own.
- R-23.4 Given a widget still loading, when the user presses the top button after 5 seconds, then the
  old load is cancelled and its answer is never shown.

### R-25 One broken Google connection
- R-25.1 Given a broken connection for one account, then the widget shows that notice at the top, naming the account, and that
  account's items are semi-transparent with a grey dashed border; items of other accounts look normal.
- R-25.3 Given an event in two accounts of which one is broken, then it looks normal.
- R-25.2 Given that account is connected again, then the notice and the dashed borders are gone.
- R-25.4 Given 3 of 5 accounts broken, then each widget shows one notice that says "3 accounts"; when
  one is connected again, it says "2 accounts".
- R-25.5 Given all of a user's 3 accounts broken, then the notice says "any account"; given a user
  with one account and it is broken, then the notice names that account.

### R-26 Server lost or signed out
- R-26.1 Given the server can't be reached, then the page keeps trying for 10 minutes, then blurs and
  shows a Refresh button.
- R-26.2 Given the server comes back within 10 minutes, then the page carries on without a blur.
- R-26.3 Given a session that has ended, then the page says "Please sign in again" with a sign-in
  button, and shows no calendar or task data.

## Devices, language and admin

### R-28 Browsers and devices
- R-28.1 Given Chrome, Firefox and Edge on macOS and Windows, and Safari on macOS, then the main flows
  (sign in, add a widget, check a task off, open a popup) work in each.
- R-28.2 Given Chrome on a Pixel 9 Pro XL and a Pixel 7, then the same flows work (checked by hand).
- R-28.3 Given screens of 14" and 32", then nothing is cut off and there is no sideways scrolling
  (checked by eye).

### R-45 Language and input
- R-45.1 Given the code, then all text the user sees comes from one place (checked by a test).
- R-45.2 Given only a keyboard, then every action can be done; given only touch, the same.

### R-29 Admin panel
- R-29.5 Given an admin, when they add or remove a feed, then it appears in or disappears from the list
  users pick from.
- R-29.6 Given a feed 4 people use, when the admin removes it, then the panel first says that 4 people
  use it and asks to confirm.
- R-29.7 Given a working, a broken and a soon-expiring connection, then each shows its state, and the
  broken one its reason.
- R-29.8 Given an admin who chooses removed, then they must confirm before anything is deleted.
- R-29.9 Given the user list, then it shows name, email, role, registration date and last
  visit, and what the server sends
  holds no events, tasks or tokens.
- R-29.12 Given a person whose account was deleted and who signs in again, then their registration date
  is that of the new account.
- R-29.10 Given a data source with a problem, then the icon is red; once it is solved, it is not.
- R-29.11 Given a problem and a waiting account at the same time, then the icon is red.
- R-29.13 Given 3 waiting accounts, then the icon shows the number 3.

### R-31 Capacity
- R-31.1 Given an app not verified by Google with 89 accounts, when the 90th connects, then the
  developer gets one email.
- R-31.2 Given 100 accounts used, when someone connects a new Google account, then they see "The app's
  user pool is full, please contact the administrator" and are not sent to Google.
- R-31.3 Given 100 accounts used, when someone connects an account that was counted before, then it
  works.
- R-31.4 Given the setting says the app is verified, then there is no limit and no warning email.
- R-31.5 Given 899 feeds, when an admin adds the 900th, then the developer gets one email.

## Personal data, settings and emails

### R-32 Protecting personal data
- R-32.1 Given a full copy of the database, then no Google tokens, names, emails,
  titles, descriptions, locations or Heads-up texts can be read from it.
- R-32.2 Given Plan-Scheme's database user, then it cannot open another app's database, and another
  app's user cannot open Plan-Scheme's.
- R-32.3 Given a run through all main flows with known fake titles, names, emails and tokens, then
  none of them is in the logs.
- R-32.4 Given the repository and the database, then the production encryption key is in neither.
- R-32.5 Given production mode with the development key, then the app refuses to start and the log says
  why.

### R-33 What is kept
- R-33.1 Given an event that ended yesterday, when the daily clean-up runs, then it is deleted.
- R-33.2 Given an event moved from yesterday to tomorrow, then it is kept at its new time.
- R-33.3 Given an event from Monday to Wednesday, when it is Tuesday, then it is kept.
- R-33.4 Given a task finished yesterday, when the clean-up runs, then it is deleted and yesterday's
  count of finished tasks includes it.
- R-33.5 Given an event with attendees, then the attendee list is not in the database.
- R-33.6 Given two tasks checked off in Plan-Scheme, one finished in Google and one undone, when the day ends, then
  the saved number for that day is 3 and the tasks are deleted.

### R-34 Time zone
- R-34.1 Given a first sign-in from a browser in Vancouver, then an event at 15:00 Toronto time shows
  at 12:00.
- R-34.2 Given a browser that gives no time zone, then Toronto is used.
- R-34.3 Given a user who changes the time zone in settings, then events, "today", overdue and the end
  of the day follow it, also on their other devices.
- R-34.4 Given the change to and from daylight saving time, then events show at the right hour.
- R-34.5 Given an all-day event, then it stays on its date in every time zone.

### R-35 Settings
- R-35.1 Given a timing or limit changed in the configuration, when the app restarts, then the new
  value applies without a code change.
- R-35.2 Given a setting with an impossible value, such as a negative limit, then the app refuses to
  start and the log says which setting.

### R-36 Production or development mode
- R-36.1 Given a database first used in development mode, when the app starts in production mode, then
  it refuses to start and the log says why. The same the other way round.
- R-36.2 Given production mode, then the debug connector cannot be switched on.
- R-36.3 Given production mode and development-style logins in the database, then the app refuses to
  start. The same for development mode with Google tokens.

### R-43 App emails
- R-43.1 Given the weekly time, then the survey reminder is sent once.
- R-43.2 Given Gmail refuses or cannot be reached, then the app keeps working and the log says that an
  email failed, without its text.
