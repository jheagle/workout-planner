# workout-planner-web

UI for the workout planner created in React. This is the ongoing work and start of swap to React along with all any future UI feature work. The current UI is in the root of this project until all parts are moved here.

## Running the UI

All UI commands run from this directory. The UI imports shared code from ../core/src, which doesn't need its own install. Saved data comes from the API server (see below).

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

Every merge to main that changes the app or the workouts publishes it to https://jheagle.github.io/workout-planner/
(`.github/workflows/deploy.yml`), or to its own domain once that is set in the repo's Pages settings: run the workflow
again after setting it. There is no API there, so anything that needs it (the planned workouts) can't load.

The built page may only load its own files and talk to its own site (`security/contentPolicy.ts`). A script or font from
another site won't load, and neither will a script or style written inside the page: put them in files.

## Screens

Plan, Today and Progress sit side by side, and Settings opens over them (`src/screens/`). The plan for them is in tm, `WP/screens`.

- Each screen has its own address (`#plan`, `#today`, `#progress`, `#settings`), so links, the back button and a reload work.
- The browser does the swiping (CSS scroll snap). The bar at the bottom always works too, since not everyone can swipe.
- All three stay on the page, so what's typed in the form is still there after a look at another. The ones out of view are
  `inert`: the keyboard and screen readers skip them.
- Something that uses sideways drags itself needs `touch-pan-y`, like the charts, or the drag changes the screen.

## Using API data

While we can generate and serve the React UI with the above `dev` command, any server data such as loading history or plans needs the api server running. The API runs in the project root rather than the ./web directory so an additional terminal window is needed to run the local UI with the local API data.

In another terminal window:
Move to the root directory `cd ..` if currently in web.
If not done yet, in root run `npm install` to prepare packages and dependencies before starting the API server.
Run `npm run serve:api` which will run the local API server. Web is already configured to connect to that local server.

Run `npm run data:logging` in the repo root to write `public/data/logging.json`: every exercise with its last session, for
the logging screen. It isn't committed, so run it again after adding workouts.
`fetchLoggingExercises()` in `src/data/exercises/` loads it.
It also writes `public/data/progress.json` for the progress charts (`npm run data:progress` writes only that one).
`fetchProgress()` in `src/data/progress/` loads it.

## Entries on the phone

The logging screen saves on the device, encrypted (see the next section), so it needs no server or connection. The functions are in
`src/data/entries/`: `saveEntry(entry)`, `listEntries(date)`, `updateEntry(id, entry)` and `removeEntry(id)`. Each returns
a promise, which rejects when the browser couldn't store the change. The types are in `core/src/logging/types.ts`.

## Your data, encrypted

`src/data/store/` keeps the change log (`core/src/changes/`) on the device, encrypted, in its own IndexedDB database.
`userStore()` unlocks it once for the whole page and reads it into memory; then `read(table)` gives the records and
`save(edits)` stores one or more edits, all or none. Entries saved before it existed move into it the first time.

- Each change is encrypted on its own with a random data key (AES-GCM). An altered, moved or missing one is noticed.
- The data key is itself locked by a key the browser uses but never gives out. There's no question to answer when the app
  opens, so it doesn't protect against someone using your unlocked phone. A passkey can take that key's place later
  (WP-52) without encrypting the data again.
- Clearing the site's data removes the keys with it. Only a backup can bring it back.
- After 500 changes, the next opening replaces them with one snapshot.
- Several tabs can save at once. A tab sees another's changes when it saves, or when it's opened again.

### Backup

The Backup section in Settings saves every table to a JSON file, and puts one back (`src/data/backup/`, with the format in
`core/src/backup/`). Putting one back only adds what's missing: what's on the device stays as it is. The CSV file is for
reading in a spreadsheet and can't be put back. Neither file is encrypted.

To put the whole history from `database/` on a phone, run `npm run data:backup` in the repo root, move
`workouts-history-backup.json` to the phone, and put it back there. Doing it again later only adds what's new.
