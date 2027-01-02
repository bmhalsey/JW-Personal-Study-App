# Study Log

An offline-capable personal study journal. Serve this directory over HTTP for development or HTTPS for installation on your phone. There is no build step or package installation.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

## Writing and finding notes

- Today has a dawn header (the sun rises as the three are done), three buttons (**Daily text**, **Reading**, **Study**) and one card for the one in hand. **Mark done** moves on to what is left; tapping a button goes back to any of them, and **Undo** takes the tick back. Nothing about the step is stored: it is worked out from the day's own ticks.
- **Add a note** opens the comment (daily text) or one-sentence box (Bible reading) in the card. The line at the foot of each card opens everything else: application, questions, verse, gem and links. An earlier day that is complete opens as a short look at what was written.
- **This week's scripture** suggests one verse: first from verses saved for the week's reading, then from `verses.js`, a list of references only. **Swap** chooses another; the choice is `v_<Monday>` in the garden's record. **Check** shows the words saved in the Treasury or typed in a daily text. Words typed there are kept in the Treasury and never replace words already there. Until they are saved they wait on this device, each under its own verse (`dsl.verseDrafts.v1` in the browser's storage).
- The day before a meeting, and on the day, a card shows the same ticks as Week (`mwReady`, `weReady`, `mwAttend`, `weAttend`, in the week the meeting is in). Without meeting days it offers to set them.
- **Personal study** and **Notebook** entries use the full-screen writer for longer writing. Personal study's application and next question sit under the writer, with **Save to Questions**.
- One formatting bar works in every text box and the writer: bold, headings, bullets, numbers, checklists, quotes, indent/outdent and web links. Notes stay as portable plain text; **Read note** shows the formatting.
- **Connected thoughts** links entries and shows incoming links. **Search everything** (or Ctrl/Cmd+K) searches daily studies, library entries, weekly/monthly notes, ministry notes, and quiz results.
- The arrows in the header move a day at a time. Tapping the date opens the week, each day filled when all three are done and outlined when some are, and a box to go to any date.
- Streaks and daily completion tracking are shown by default; either can be turned off in Settings.

## Week and the garden

- **Week** is a path toward sunrise (Proverbs 4:18): daily text, Bible reading, then the meetings and ministry in the order of the days chosen under **Choose my days** (also in Settings; the days sync). Rings fill as steps are done and the sky brightens with them. Nothing is ever marked as missed; an open step says "Still open".
- Tapping a day or a chapter on Week writes to the same records as Today. Only the changed boxes of a day or week are saved, so two devices, or a tap made while notes are still loading, never blank each other.
- **Family Worship** is a bonus, not a step: a butterfly beside the path. It has no day, is never called open, and the light, flowers and trees never depend on it. In each week it was had (`family` in the week's record, past weeks included) the butterfly turns gold and joins the garden. The setting hides all of it and deletes nothing.
- **More for this week** holds the workbook reading, assignment, public talk notes, monthly report and questions about the week. Boxes from earlier versions of the page appear there, still editable, on weeks where something was written in them (`old:true` in `WEEK_FIELDS`). Never remove a field from `WEEK_FIELDS` or `PATH_FIELDS` in `app.js`: what is not listed there is not loaded, searched or backed up.
- **My garden** grows from weeks with the reading finished, "Studied" ticked for both meetings (or marked as having no meeting) and the daily text on five or more days. With no reading planned, reading on five days counts. Four good weeks, in a row or not, grow a tree named for what was read; its fruit are gems from those weeks. Past weeks in flower are kept in `progress/garden` and never removed.
- `scenes.js` draws both pictures and never touches notes. Motion stops when the device asks for reduced motion.
- **Month** shows each week at a glance plus the numbers for the monthly report.

## Progress and review

- **Progress** opens with **Quiz me** and **Review verses**, then the year (a square for every day), Bible reading, books, meetings, Family Worship and ministry. Month and History are there too.
- A question you missed in a quiz comes back 3 days later, then 7, then 14 as you get it right. This is worked out from the saved quizzes, so nothing else is stored. Today shows one line only when a verse or question is ready.
- Once a book has notes, it can be chosen for a quiz. Flashcards work without AI.

## Books

- **Library, Books, Add book**: choose a publication's EPUB, or type a title and how many chapters it has. Each chapter can be checked off and has boxes for what you learned, key scriptures, how to apply it and a question to look into.
- Only the title and the list of chapters are read from an EPUB and saved. The book's text is never stored, uploaded or added to this repository.
- Books are saved in the `books` collection and each chapter's notes in `lessons`; both are private to the account, included in backups and found by search. Finishing a chapter also checks off Personal study for the day.

## Daily text, reading and display

- With the daily text EPUB loaded, the Daily text Scripture box fills in the day's text the way the book writes it (for example "He honors those fearing Jehovah.—Ps. 15:4."), with the full verse one tap away.
- Bible reading lists today's planned chapters with JW Library links; ticking them all checks off the day.
- Read-through shows how far you are, an estimated finish date at your pace, and an optional finish-by goal that also sets next week's suggested reading.
- Settings, Look and feel: Match phone / Light / Dark, text size, and the home screen name and icon.
- On a computer, Today shows the card in hand on the left and the scripture and meeting cards on the right.
- The fonts (Figtree and Source Serif 4, Open Font License, in `fonts/`) come with the app, so they work offline.

## Bible reading, scriptures and Library

- Bible reading asks questions that fit the kind of book (accounts, law, poetry and wisdom, prophecy, letters), starting with a one-sentence summary; on a busy day that line is enough and the rest folds behind "Go deeper".
- `intros.js` holds book and section introductions (Genesis to Deuteronomy so far), written for this app in its own words from jw.org, the Watchtower Online Library and the Study Bible, without spoilers. They show when a new book or section starts, with links to the Study Bible and the book's introduction video.
- Library: Books, Notebook, Scriptures (every scripture written anywhere in the app, by book and chapter, plus the Treasury), Follow-up (Questions and Prayer) and Read-through. Meeting notes open from the Week tab; Trash from Settings. Scriptures typed in a note show underneath as JW Library links.
- Same-day edits from different devices are merged box by box instead of overwriting each other.
- Settings: an optional privacy PIN (only while signed in, so it can be reset), an iPhone Shortcuts reminder guide, and daily text books saved privately to the signed-in account.
- `.github/workflows/tests.yml` runs the syntax checks, storage tests and browser tests on every push.

## Reading paths, groups and notifications

- **Where you are** comes from the chapters marked as read. `progress/bible` holds `read` (the chapters), `log` (when each was marked read, or unmarked, one entry per chapter so ticks from two devices add up), `start`/`startAt` (a chosen starting point), `reread`/`again` (reading a part again, kept apart from `read`) and `stop` (the verse where you stopped). Changing the start writes only `start` and this week's plan, never `read`. Before an unsent change to this record goes out it is fitted onto what the account holds at that moment (`rebaseBible`), so a device that was offline never takes chapters away.
- The plan suggests each week from where you left off, skips chapters already read, stops at natural breaks and circles back after Revelation. What is left is shared out over the days that remain, worked out fresh each day and never stored. Unfinished chapters move to the next week only when **Carry over** is tapped; they go in the week's own `carryW` box (`carry` for the Workbook), so a plan already typed there, or shared with a group, never changes. One tap on Bible reading marks at most a usual day's share as read.
- **Last time** (Week and Today) shows what was read last, with your gem from that day and a box for another thought (`thought` in the day's Bible reading). `recaps.js` holds the chapter recaps (Genesis so far), written for this app in plain original words and checked against the chapter and the jw.org pages it lists: no quotations, nothing speculative. Chapters without one show your own notes.
- **Reading paths** (Week, Bible reading, My reading plan, or Settings): the whole Bible from any starting point, the Meeting Workbook's weekly reading, or **By topic**: eight topics like those on jw.org's Bible Teachings pages, five short readings each, with JW Library links. The Memorial Bible reading from the daily text book is added on top in the days before the Memorial (it can be turned off).
- **Groups** (`together.js`, needs sign-in): start a group, invite people with a link or an 8-character code, and see each other's daily text comments, hearts, replies and progress rings. Daily text comments are shared by default; progress is shared unless turned off; Bible reading notes only if turned on. Anyone can leave; whoever starts a group can rename it, make a new code, remove people and hide comments. One person's Meeting Workbook reading fills in for everyone in the group.
- **When a Groups save does not go through**, the app says so next to the button, in plain words, and keeps what was typed. In `together.js`, `attempt()` is for changes to who is in a group (start, join, leave, rename, new code, remove): it waits for the server, says "still trying" after 6 seconds and stops waiting after 30, and never leaves a half-done change waiting on the device. `queued()` is for hearts, replies, hiding, switches and your name in Settings: they show at once, go out by themselves when there is a connection, and are put back if refused. New buttons should use one of the two. If the database still has rules from before Groups, the Groups page shows a **Groups need one setup step** card with the steps and a **Check again** button.
- **Notifications**: reminders for the daily text and Bible reading at chosen times (skipped when already done), Saturday planning, a monthly backup reminder, and instant notices for hearts and replies. They are sent by the Cloud Functions in `functions/` through Firebase Cloud Messaging. On iPhone they need the app on the Home Screen (iOS 16.4 or later).
- **Sharing choices** change only what they are about: a new name updates what is already in a group, and turning a choice off takes out everything of yours it covered, however old (`tidyShares()`, only once the server has confirmed your choices). Turning it on again shares the last 8 days.
- **Opening the app** (`sw.js`): newest files first, but the saved copy after 4 seconds without an answer or when the website answers with an error. Raise `V` in `sw.js` and every `?v=` in `index.html` together for each release.
- `firestore.rules` decides who can read and write what: your own notes stay yours, and a group's posts are visible only to its members. `tests/firebase/rules.test.mjs` checks those rules on the Firebase emulator.

### Publishing the Firestore rules (needed for Groups)

Merging to `main` updates the app but not the database rules; those are published by hand, once, and again whenever `firestore.rules` changes. This needs no upgrade and costs nothing:

1. Open the [Rules page](https://console.firebase.google.com/project/jw-personal-study-app/firestore/databases/-default-/rules) in the Firebase console, signed in with the account that owns the project. (By hand: project `jw-personal-study-app`, Firestore Database, Rules.)
2. Select everything in the box, delete it, and paste all of [`firestore.rules`](firestore.rules).
3. Tap **Publish**, wait a minute or two, then open Groups in the app. The setup card is gone once the rules are live.

### One-time setup for groups and notifications

1. **Upgrade the Firebase project to the Blaze plan** (Firebase console, bottom left, Upgrade). Scheduled functions need it. For a family-sized group, use stays inside the free amounts. In the Google Cloud console, under Billing, Budgets and alerts, set a $1 budget alert so you hear about any charge.
2. **Create the web push key**: Firebase console, Project settings, Cloud Messaging, Web Push certificates, Generate key pair. Put the key in `BUILT_IN_VAPID` in `together.js` (it is a public key). Until then it can be pasted in Settings, Notifications, on one device to try it.
3. **Deploy the rules and the functions** from Google Cloud Shell (shell.cloud.google.com, signed in with the account that owns the Firebase project):

   ```sh
   git clone https://github.com/bmhalsey/JW-Personal-Study-App.git
   cd JW-Personal-Study-App/functions && npm install && cd ..
   npx -y firebase-tools@latest login --no-localhost
   npx -y firebase-tools@latest deploy --project jw-personal-study-app --only firestore:rules,functions --force
   ```

   The first deploy turns on the Google services it needs and can take several minutes. If it stops with a message about permissions still being set up, wait five minutes and run the last command again. The functions run in `us-central1`, which matches a `nam5` (United States) database; for another database location, change `REGION` in `functions/index.js`.
4. Run the deploy command again whenever `firestore.rules` or `functions/` change.

## Saving and recovery

Local notes save automatically to this browser. Keep backups outside the browser: clearing site data removes local notes and pending changes.

Sync uses this app's own Firebase project, built into `adapters.js` (those values identify the project and are meant to be public; Firestore rules keep each account's notes private). In Settings, **Create account** once, then **Sign in** with the same email and password on other devices. A device only contacts Firebase after it has signed in. Firebase sync retains changes in a local outbox until the server acknowledges them. The status distinguishes **Saved on this device**, **Waiting to sync**, and **Synced**. Failed writes retain their pending changes and offer Retry. Existing Firebase setup is still required for cross-device sync.

Library deletions move to **Trash**, where entries can be restored. Trash is included in JSON backups. Settings offers weekly backup reminders, the last backup creation date, JSON download/file restore, Markdown export, and a printable document for saving as PDF. Restore previews replacement counts and retains a local recovery copy before replacing entries. Daily text EPUB files and device settings are separate from note backups.

Full backups wait for all collections to load; cloud collections require an initial server-backed snapshot to avoid silently exporting only a partial offline cache. Subsequent changes and pending edits are included. Browser storage is finite: storage failures show an unsaved status rather than silently falling back to temporary memory.

## Releasing

When any app file changes, raise `V` in `sw.js` and the same number in the `?v=` of every script in `index.html`. A test checks that they match.

## Validation

```sh
node --check app.js
node --check adapters.js
node --check sw.js
node --check intros.js
node --check scenes.js
node --check recaps.js
node --check verses.js
node --check together.js
node --test tests/storage.test.cjs
node --test functions/test/logic.test.js
(cd tests/firebase && npm install && npm test)   # security rules, needs Java
python3 -m unittest discover -s tests -v
```

Browser tests need the server running, Python Playwright, and `/usr/bin/chromium`. Set `STUDY_TEST_URL` to use a different server address. Each test uses a disposable browser context. Tests cover existing notes, writing and formatting, offline persistence, connections and search, Trash, backup/restore recovery, full collection export, responsive layouts, and storage failures. Cloud acknowledgement and reload recovery are tested with simulated Firebase responses; a real multi-device Firebase session requires your configured account.
