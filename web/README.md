# workout-planner-web

UI for the workout planner created in React. This is the ongoing work and start of swap to React along with all any future UI feature work. The current UI is in the root of this project until all parts are moved here.

## Running the UI

All UI commands run from this directory. The UI imports shared code from ../core/src, which doesn't need its own install.

## Getting started

`npm install` to build the packages and dependencies

### Lint and Typecheck

Code must follow quality standards and pass linting and typecheck.
`npm run lint`
`npm run typecheck`

### Run local dev files

`npm run dev` to run a server that produces a localhost url that can be used in the browser.

### Run the tests

`npm test` to run the available code tests.

### Build the Web files

`npm run build` to create the built dist files.

The build also writes `dist/sw.js` (from `offline/`), a service worker that keeps every built file on the device, so the
app opens with no connection after one visit. It needs HTTPS or localhost; `npm run preview` shows it. After a new
build, the old version stays until you press Update in the notice, or all its tabs are closed, so a page is never
reloaded while you're logging. It looks for a new build when it's opened and when you come back to it. The dev
server has no service worker.

### Online

Every merge to main that changes the app or the exercises publishes it to https://jheagle.github.io/workout-planner/
(`.github/workflows/deploy.yml`), or to its own domain once that is set in the repo's Pages settings: run the workflow
again after setting it. There is no server: each person's data stays on their own device.

The built page may only load its own files and talk to its own site (`security/contentPolicy.ts`). A script or font from
another site won't load, and neither will a script or style written inside the page: put them in files.

## Screens

Plan, Today and Progress sit side by side, and Settings opens over them (`src/screens/`). The plan for them is in tm, `WP/screens`.

- Each screen has its own address (`#plan`, `#today`, `#progress`, `#settings`, `#privacy`), so links, the back button and a reload work.
- The browser does the swiping (CSS scroll snap). The bar at the bottom always works too, since not everyone can swipe.
- The privacy page (`#privacy`, `src/privacy/`) opens over them too, from Settings and the intro. When the app keeps or sends
  something new, change that page in the same PR.
- All three stay on the page, so what's typed in the form is still there after a look at another. The ones out of view are
  `inert`: the keyboard and screen readers skip them.
- Something that uses sideways drags itself needs `touch-pan-y`, like the charts, or the drag changes the screen.

### The intro

`src/intro/` shows itself once, when nothing is logged on the device, and again from Settings ("Show the tour"). A step
points at the part of the app with the same `data-tour` name, so keep that attribute when moving a part.

## Where the data comes from

- **Shared by everyone:** the exercises and muscles. Run `npm install` and `npm run data:logging` in the repo root to write
  `public/data/shared.json` from `database/`; it isn't committed. `fetchSharedData()` in `src/data/shared/` loads it.
- **The user's own:** workouts, weigh-ins, activities and plans are only on their device, in the encrypted store below.
  The last sessions, the charts and the planned days are worked out from it: `readLoggingExercises()`,
  `readProgress()`, `readPlannedDays()` and `readMusclePriority()`.

The app doesn't use the API server. A new browser starts empty: put a backup back in Settings to have workouts to look at.

## When something breaks

A screen that can't be drawn shows "Something went wrong" (`src/problems/`) in place of an empty page. That, and any error
nothing else handled, leaves a short note on the device (`src/data/problems/`): the last ten, in the browser's storage.

A note has the time, the kind of error, the screen, and the places in the built code. It never has the error's message,
which can quote what the user typed. The built file's name in a place says which build it was: build that commit again with
`npx vite build --sourcemap` to find the line. Nothing is sent.

## Entries on the phone

The logging screen saves on the device, encrypted (see the next section), so it needs no server or connection. The functions are in
`src/data/entries/`: `saveEntry(entry)`, `listEntries(date)`, `updateEntry(id, entry)` and `removeEntry(id)`. Each returns
a promise, which rejects when the browser couldn't store the change. The types are in `core/src/logging/types.ts`.

### A planned day, set by set

Each tap on **Set 2 done** logs one set and starts the rest (`src/plan/PlannedWorkout.tsx`). A set starts from the one before
it (`core/src/plan/nextSet.ts`), and the same set again counts up its line, so three taps are one line, "3 x 8". An exercise is
done when its planned sets are.

### A past workout again

**Do this again**, on Today when nothing is planned and on each past workout in Progress, makes the same kind of list from a past
day. Both kinds become exercises to do (`core/src/plan/exercisesToDo.ts`), and `src/data/plan/startedWorkout.ts` remembers which
one is going. Each set starts from the same set of that day, until one is done another way.

### The rest timer

A rest starts with each save (`src/rest/useRest.ts`) and keeps the time it ends, so it's right again after the phone was locked.
Two choices in Settings, remembered on the device:

- **Sound when rest is over**, off at first. It plays along with music, and vibrates where a web app can (not on iPhones). Browsers
  only allow sound after a tap, so the first tap gets it ready. With the phone locked or another app open, don't count on it.
- **Keep the screen on while resting**, on at first, where the browser can. It stops 10 seconds after the rest.

### Another exercise in place of a planned one

**Change** on a planned exercise lists the similar ones first (`core/src/exercises/similarExercises.ts`: the muscles they work,
and how much). An entry done in place of a planned one has its _id in `instead_of`, and ticks that one off. The import to
`database/` leaves the field out.

### Finding an exercise

The search looks at the name first, then at what the exercise is for and done with (`core/src/exercises/searchWords.ts`):
"cable chest" finds "Cable Fly". Words that signs and people use, and we don't, go there. `scripts/write-logging-data.js` gives
the muscles their everyday names.

### Exercises of your own

"Add your own exercise", under the list in the log, saves one on the phone (the `exercises` table, `custom: true`).
Anything that shows exercises has to read them through `withOwnExercises()`, or these are missing. The copied text carries
the ones it uses, and `scripts/import-entries.js` adds them to `database/` with the same `_id`.

Settings lists them (`src/ownExercises/`), to rename one, pick its muscles, or remove it when nothing is logged or planned
with it. The muscles are in the exercise's own record: the main one counts for whole sets, the others for half
(`core/src/exercises/exerciseMuscles.ts`). Anything that counts muscles has to read them through `withOwnMuscles()`.

## Your data, encrypted

`src/data/store/` keeps the change log (`core/src/changes/`) on the device, encrypted, in its own IndexedDB database.
`userStore()` unlocks it once for the whole page and reads it into memory; then `read(table)` gives the records and
`save(edits)` stores one or more edits, all or none. Entries saved before it existed move into it the first time.

- Each change is encrypted on its own with a random data key (AES-GCM). An altered, moved or missing one is noticed.
- The data key is itself locked by a key the browser uses but never gives out. There's no question to answer when the app
  opens, so it doesn't protect against someone using your unlocked phone. A passkey can take that key's place later
  (WP-52) without encrypting the data again.
- "Delete all my data" in Settings (`src/yourData/`) removes all of it, with the keys and the app's settings. A new database or
  storage name has to be added to `deleteAllData.ts`.
- Clearing the site's data removes the keys with it. Only a backup can bring it back.
- After 500 changes, the next opening replaces them with one snapshot.
- Several tabs can save at once. A tab sees another's changes when it saves, or when it's opened again.

### Accounts (not in the live app yet)

A build only has accounts when it's told where the sync server is: `VITE_SYNC_SERVER=/sync npm run build`. The server has to be on
the app's own site. The live build has none, so nothing shows. Before that changes:

- The server's backups have to let go of a deleted account within 30 days (WP-36), and the privacy page has to say so.
- The privacy page and the intro already say what's different in a build with accounts. Read them again before it goes live: the
  page about who hosts the app depends on where that is.
- The Account card says it's an unfinished test version, in every build with accounts. Take that out last.

Settings then has an Account card (`src/account/`): an email address, then the code from the email. The app remembers that it waits
for a code, since phones often close it while someone looks at their email. A sign-in link's token is taken out of the address at
once, and only used after a tap, since programs that check emails open links too.

### The recovery key

All of an account's devices use one data key. `src/data/key/` gets it from the first device to the next without the server being
able to read it: the server only keeps it locked with the recovery key, 55 letters and digits that only the user has.

- `findKeyState()` says what a signed-in device has to do, and the Account card shows it (`src/account/RecoveryKey.tsx`). On the first
  one it shows a new key once, and asks for its start and end before `keepRecoveryKey()`. On another it asks for the key and
  calls `joinAccount()`. Other open tabs then have to load the page again.
- What was logged on a device before it joined is kept, and goes to the others with the next sync.
- A typo is noticed before anything is tried. A lost recovery key can't be made again by anyone: the data is then only on the
  devices that have it, and in backups.
- Do this before the first sync: changes encrypted with another key don't open on the other devices.

### Passkeys

`src/data/passkey/` adds a passkey to the account and signs in with one. Most passkeys can also make a secret, the same each time,
that only this site gets. The data key is locked with it once more, so a new device signs in and opens the workouts in one tap.

- The secret never leaves the device. `writeAnswer()` writes out what's sent by hand, because the browser's own `toJSON()` includes it.
- Some can't make one, such as those kept in LastPass. They only sign in, and a new device also asks for the recovery key.
- "Add a passkey" shows once the device has the account's key, so after the recovery key.
- A passkey belongs to the domain it was made on. It doesn't work on another one, nor on a preview.
- `src/data/key/accountLock.ts` and `src/data/passkey/readSecret.ts` hold the texts the keys are made from. Changing one locks people out.

### A passphrase

For someone whose passkey can't open the workouts (LastPass): `setPassphrase()` locks the data key with a passphrase as well, and
`joinWithPassphrase()` opens it on a new device (WP-42).

- Settings always offers one (`src/account/Passphrase.tsx`), below the passkeys. A passkey that opens the workouts is safer, but the
  one on the phone may not be on the laptop, and the app can't tell.
- A new device asks for it first, and the recovery key always works instead.
- Argon2id stretches it first, with 64 MiB and 3 passes: about 0.7 seconds on a laptop, and 3 on a slow phone. We use
  `@noble/hashes`, which is plain JavaScript. The page's policy (`security/contentPolicy.ts`) would need an exception for WebAssembly.
- The server can't read it, but someone with a copy of the locked key can keep guessing. So it has at least 15 characters.
- "Suggest one" fills in six random words (`suggestPassphrase()`). The list is the EFF's short one, CC BY 4.0, without a few words
  (`src/data/key/words.ts`). That's 1,278 words, so about 62 bits: far more than anyone can guess.
  `typeInto()` puts them in the field as if they were typed, since password managers watch for that.
- Each lock says its own cost, so `COST` can go up later. `cleanPassphrase()` is part of the format: changing it locks people out.

### Syncing

`src/data/sync/autoSync.ts` syncs when the app opens or is opened again, two seconds after a save, and when the connection comes
back. Without one it tries again after 1, 2, 4 and at most 16 minutes. `src/sync/useSync.ts` runs it for the whole app, and the
Account card shows how it's going, with "Sync now".

- Each time it first checks that this device has the key of the account that's signed in. If not, nothing is sent or received.
- What comes from another device shows up on the screens by itself. What's typed in a form stays.
- "Only sync by itself on Wi-Fi" only shows where the browser tells what the connection is: Chrome on Android does, iPhones don't.
- Once the server says nobody is signed in, it asks nothing more until someone signs in or taps "Sync now".

"Sign out" asks first whether the workouts go too, for a computer that others use (`src/account/SignOut.tsx`). It syncs once more, and
only deletes them when `hasUnsentChanges()` says the server has everything. Signed in to one account on a device with another one's
workouts, `src/account/OtherAccount.tsx` offers to delete those: the two never mix.

"I'm on a shared computer" at sign-in (`src/data/shared/`) is for a library, for example. What's stored there is the same, but the
lock of its data key isn't stored with it: it's only in the open tabs (`tabKey.ts`, in `sessionStorage`). So nobody can read what's
left after the app is closed, however that happens, and `openSharedComputer()` deletes it when the app opens again.
- A second tab asks the first one for the lock. Web Locks tell it whether there is one.
- The lock works for 12 hours after signing in, like the session on the server: some browsers open the last tabs again.
- It syncs at once after each save, and the browser asks before the app is closed with something unsent.
- Settings, such as the unit and the time a rest ends, aren't encrypted, here or on any device. They're deleted with the rest.

"Sign out my other devices" is for a lost phone (`src/account/SignOutOthers.tsx`): that phone stops syncing and has to sign in again.
What's on it stays, and so does its passkey, so the text says to remove that too.

"Delete my account" in the Account card deletes everything the server keeps (`sync/README.md`), then `leaveAccount()` lets go of it
on this device. The workouts stay, and can go to a new account. The account's other devices are signed out and keep theirs. To use
one of those with a new account, its data first has to go through a backup.

### Backup

The Backup section in Settings saves every table to a JSON file, and puts one back (`src/data/backup/`, with the format in
`core/src/backup/`). Putting one back only adds what's missing: what's on the device stays as it is. The CSV file is for
reading in a spreadsheet and can't be put back. Neither file is encrypted.

To put the whole history from `database/` on a phone, run `npm run data:backup` in the repo root, move
`workouts-history-backup.json` to the phone, and put it back there. Doing it again later only adds what's new.
