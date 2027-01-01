# workout-planner-sync

Keeps each account's data in step between its devices, without being able to read it. A device seals every change
before it sends it (`web/src/data/store/seal.ts`); this server stores the sealed entries in order and hands them to the
account's other devices. The design is in tm: `WP/security-design`, D4.

**Not in use yet.** The app's sign-in screen is left out of the live build (`VITE_SYNC_SERVER`, `web/README.md`). The server
can run as a test for people we list. It has no email service (HOST-4), and real accounts wait for a host of their own (WP-36).

## Requests

| | |
|---|---|
| `POST /entries` | `{ "entries": [{ "device", "number", "iv", "data" }] }`, iv and data in base64. Answers `{ "last": <place> }`. All are stored, or none. Sending the same ones again is fine |
| `GET /entries?after=<place>&limit=<n>` | `{ "entries": [{ "place", "device", "number", "iv", "data" }], "more" }`, in the order they arrived. Ask again from the last place while `more` is true |
| `GET /key` | `{ "account", "lock": { "iv", "data" } }`: the account's data key, locked with its recovery key, or null when it has none yet. The lock only opens together with the account's id. Also `"passphrase": { "salt", "memory", "passes", "iv", "data" }`, or null |
| `POST /key` | `{ "iv", "data" }`. Keeps the first one. Answers `{}`, also when the same one is sent again |
| `POST /key/passphrase` | `{ "salt", "memory", "passes", "iv", "data" }`: the data key, locked with a passphrase. A new one takes the old one's place |
| `DELETE /key/passphrase` | Forgets it. The recovery key still works |
| `POST /sign-in` | `{ "email" }`. Emails a link and a code to sign in with. Answers `{ "request" }`, which the code needs. It's the same with and without an account |
| `POST /session` | `{ "token" }` from the link, or `{ "request", "code" }`. Signs this device in, and answers `{ "email" }`, for the app to show who that is |
| `POST /session` | `{ "passkey" }`, what the browser gave for a challenge. Answers `{ "email", "account", "lock" }`: the data key locked with this passkey, or null when it only signs in |
| `POST /passkeys/challenge` | `{ "challenge" }`, for a passkey to sign. It works once, for 5 minutes. No sign-in needed |
| `GET /passkeys` | `{ "passkeys": [{ "id", "canUnlock", "createdAt", "lastUsed" }] }`, the oldest first |
| `POST /passkeys` | `{ "passkey", "lock": { "iv", "data" } }`: a new one, as the browser gave it, and the data key locked with it, or null |
| `DELETE /passkeys?id=<id>` | Forgets one. Devices that are signed in stay so |
| `POST /session` | With `"isShared": true` as well, for a computer others use too: the sign-in ends when the browser closes, and after 12 hours in any case |
| `GET /session` | `{ "email" }` of who is signed in on this device, or null |
| `DELETE /session` | Signs this device out |
| `DELETE /session/others` | Signs all the account's other devices out, for a lost phone. What's on them stays there |
| `POST /plans` | `{ "request" }`, as core's `planRequest` makes it. Starts on a plan and answers at once: `{ "status": "working", "id", "round" }` |
| `GET /plans` | Where it is: `"none"`, `"working"`, `"made"` with the `"plan"`, or `"failed"` with a `"reason"` |
| `POST /plans/errors` | `{ "id", "round", "errors": [{ "path", "message" }] }`: what the phone's checks found wrong. A better one is made |
| `DELETE /plans?id=<id>` | Forgets it: the phone has it, or doesn't want it any more |
| `DELETE /account` | Deletes the account and everything kept for it, and signs all its devices out |

An error is `{ "error": <reason> }`: 400 for a wrong request, 401 without a sign-in, 409 for a gap in a device's numbers, a
different entry under a stored one, a second key, a passphrase without a recovery key, or a passkey too many, 413 for too much (`src/entries/limits.ts`), 429 for too often (`src/signIn/limits.ts`), or for too many plans, then with `"until"`, when the next one can be.

## What the server can see

Each account's email address. Which account an entry belongs to, which device wrote it (a random id), its number, its size and when it arrived. Also
when each device signed in, and about which day it was last used, when each passkey was made and last used, and what its plans cost and when the last ones were made. Never what's in an entry. The log has a line for each request: its method, path, status, how long it took, and a reference, without who it's from. A failure also has its code, and never its text, since a database error's can hold what was sent. The answer to it has the same `reference`, so someone can tell us which one it was.

## Plans

The AI planner's part on the server (WP-56, `src/planner`). **It's off without a key:** when `ANTHROPIC_API_KEY` isn't set, there's
no `/plans`, and the app shows an example.

- A plan request can be read here, unlike everything else. It's kept in memory only, until the phone has the plan and says so,
  or an hour after it was made. Never on disk, and never in a log: a failure is one word.
- Only the app's own fields get through (`readPlanRequest`), so a sign-in can't use our key for other questions.
- A plan takes minutes, so it's made after the answer. The phone can close and ask later.
- The checks run on the phone, which knows the real names. The model gets one more try with what's wrong, then the next model
  starts fresh with two. After that there's no plan, and it doesn't count.
- When someone stops a plan halfway, the model still finishes: what it cost can't be known otherwise. The answer is dropped.
- A restart loses what's being made. The phone then hears `"none"`.

### The models, and the way out

- Haiku is asked first, then Opus (`core/src/planner/model/plannerModels.ts`). When Opus declines by mistake, the API may ask
  another model itself. Haiku doesn't have that, so there the next one in line is Opus.
- The server has no way to the internet but one: the container `way-out`, a small proxy that only connects to
  `api.anthropic.com` (`src/wayOut`). What goes through stays encrypted, so it sees neither the key nor a request. It has no
  secrets, and isn't on the database's network.
- The SDK tries again by itself when the API is busy. Its log is off, and the API's own words about an error are left out of ours.

### What plans may cost

The caps are in `src/planner/caps.ts`: US$3 an account and US$10 for everyone in a calendar month, and two plans in ten days.

- Before a request goes out, the most it can cost is put aside (`reserveCost`), or it's refused. After the reply, the real cost
  takes its place (`settleCost`). When the server stops halfway, or the cost isn't known, all of it stays counted.
- One case can go a little over: the model declines halfway and another one finishes. Both are paid for, and counted. The spend
  limit in the Claude Console is there for what we miss.
- The database keeps what each account cost by month, and when its last plans were made. Never anything of a plan. Deleting the
  account removes both. Everyone's total stays, and names nobody. So someone who deletes their account and starts again has a
  new cap, but not a way past everyone's.

## The data key

Everything in an account is sealed with one key, made on its first device. A second device needs the same one, so the first
sends it here, locked with the recovery key. That's a long code shown once at sign-up, which only the user has. The server
never gets the code or the open key, so nobody here can open the data, and a lost code can't be made again.

The first one sent stays: the database lets the server add a locked key, but not change or remove one. So a stolen sign-in
can't put another in its place, and when two devices make a key at once, the second is told to use the first one's.

### A passphrase

Someone whose passkey can't open the data (LastPass) would need the recovery key on every new device. They can choose a
passphrase instead (WP-42). The app stretches it with Argon2id and locks the data key with the result.

- The server gets the locked key and how it was stretched (salt, memory, passes), never the passphrase.
- Unlike the other locks, this one can be guessed at by someone who has a copy of it: from the database, or with a stolen
  sign-in. Stretching makes each guess slow, but only a long passphrase is safe. So the app has to ask for a good one.
- It needs a recovery key first, and can be changed or removed. With a stolen sign-in someone could do that too: then the
  recovery key still opens everything.

## Signing in

There are no passwords. A link in an email shows that someone can read that address, and the first one makes the account.

- It works once, for 15 minutes. Using one also ends the other links and codes of that address.
- Its token comes after the `#`, so browsers never send it with a page's address. The app has to send it itself, after a tap,
  so a mail scanner that only opens links doesn't use it up.
- The email also has a code to type in, since a link on an iPhone opens in Safari and not in the app on the home screen. It has 8
  letters and digits, works only on the device that asked, and stops after 5 wrong tries.
- The database keeps only the hashes of the token and the code. The server removes them, and the
  address next to them, once they're an hour old. It looks every hour (`src/start/clearEveryHour.ts`), so that's two hours at most.
- Nothing looks up whether an address has an account, so nothing can tell. Each address can be sent 5 links an hour, and each
  network can ask for 20 in a quarter of an hour. Networks are counted in memory only.
- Behind our own proxy, set `isBehindProxy`, or everyone counts as one network. Without one, don't: the header it reads could be
  made up.

## Passkeys

A passkey signs in with a fingerprint, a face or a PIN, and can open the data in the same tap. It's added to an account that's
signed in already, so the first time is always by email, and that keeps working when a passkey is lost.

- The browser makes it for the domain in `APP_ADDRESS`. **When the app moves to another domain, everyone has to make new ones.**
- The server only gets the public key. It checks each answer (`@simplewebauthn/server`): a challenge we gave that wasn't used
  yet, our own site, the signature, and that the device checked who it was.
- Most passkeys can also make a secret that never comes here (WebAuthn calls it PRF). The app locks the data key with it and sends
  that along. Those kept in LastPass, for one, can't: they only sign in, and the app then asks for the recovery key.
- Challenges are in memory. After a restart, someone who was just signing in has to tap again.
- An account can have 20. A stolen sign-in could add one, so the app has to show them all (`GET /passkeys`), to remove.

## Sessions

Signing in gives a device a random token in a cookie that scripts can't read, and that is only sent over HTTPS and with the
app's own requests (`src/sessions/sessionCookie.ts`). The database keeps only the token's hash, so a copy of it signs nobody
in. A session ends after 30 days without use, and after 180 days in any case (`src/sessions/lifetimes.ts`). On a shared
computer that's 12 hours, and its cookie has no age, so browsers drop it when they close. Some keep it to open the same pages
again, which is why the server ends it too. The rows of sessions that ran out are removed every hour. A stolen one gets sealed entries, not what's in them.

## Deleting an account

`DELETE /account` removes the account's row, and everything that refers to it goes with it: entries, the locked key, passkeys and the
sessions of every device. The sign-in links of its address go too. The server can only remove a whole account
(`delete_own_account` in `src/database/schema.sql`), never one entry. What's on the devices stays there, so a stolen sign-in
that deletes the account doesn't take anyone's workouts. The same address can start again with a new, empty account.

`src/account/deleteAccount.test.ts` looks for the account in every table, so a new table can't be forgotten. The backups have to
let go of it as well: within 30 days (WP-36).

## How accounts are kept apart

1. The account comes from the session, never from the request.
2. Every query names the account.
3. Postgres checks again (row-level security in `src/database/schema.sql`): a query that forgets the account finds nothing.
   For that, the server must sign in as a member of `sync_app`, never as the owner. That role can add entries, but not
   change or remove them, other than with their whole account. A session's row is open only to its own token and its own account. Accounts are made, and sign-in
   links kept and used, only by a few functions that run as the owner.

## Running it

`compose.yaml` runs it next to a Postgres of its own. It needs a `.env` file in this folder, readable only by you
(`chmod 600 .env`), which git ignores:

| | |
|---|---|
| `OWNER_PASSWORD` | The database owner's, for the setup only. `openssl rand -hex 32` |
| `SERVER_PASSWORD` | The server's own, made the same way. Not the same one |
| `APP_ADDRESS` | Where the app is, for the link in the emails: `https://...` |
| `TESTERS` | The email addresses that may sign in, with commas between them |
| `ANTHROPIC_API_KEY` | For the plans, and only for them: a key from its own workspace in the Claude Console, with a monthly spend limit there. Leave it out for no plans |

```shell
docker compose up -d --build --wait server
```

- **The setup** (`src/database/setUp.ts`) runs before each start. It makes what's missing in the database, and the server's own
  role in it, then stops. The server never has the owner's password, and doesn't start when it's signed in as the owner.
- **Emails aren't sent.** They're files in the server's memory, gone when it stops, and only for the addresses in `TESTERS`. The
  others get the same answer and no email. To read them: `docker compose exec server sh -c 'cat /mail/*'`
- **Nothing is open to the outside.** There are no ports. The containers can't reach the internet either, other than the one address
  that `way-out` passes on. A proxy that joins the
  network `workout-planner-internal` reaches it at `workout-planner-sync:3200`. It has to serve it on the app's own site, take the `/sync` off the
  address, and add the visitor's address to `X-Forwarded-For`.
- `OWNER_PASSWORD` only counts when the database is first made. The others can change: start it again after.
- `docker compose down` keeps the data. With `-v` it's deleted for good, and the backups with it.
- `HOSTING.md` has the steps to put it on a server, with the proxy's settings.

`npm run mail:mock` makes a page that shows how the sign-in email looks.

## Backups

`docker compose run --rm backup` makes one: all of the database, locked with [age](https://age-encryption.org) before it's written.
**They're on the same server for now and nothing makes them by itself, so they don't help yet when it's lost (WP-51): no real
accounts before that.**

1. At home, not on the server: `age-keygen -o backup-key.txt`. Keep that file somewhere safe and never on the server. Without it, no
   backup can ever be opened.
2. Add to `.env` on the server: `BACKUP_KEY`, the public key it shows (`age1...`), which can only lock. And `BACKUP_PASSWORD`, made like
   the other passwords.
3. `docker compose up -d --build --wait server` makes the role for it: it reads everything and changes nothing. Then
   `docker compose build backup`.

**To restore,** into an empty database only: `docker compose up -d --wait database`, then
`docker compose run --rm -T restore <name> < backup-key.txt`, and start the server as always. It's all of it or nothing: a damaged
copy or another key is refused. The key passes through the server's memory, so take it off that computer afterwards.

- **Everyone has to sign in again** after a restore: who was signed in isn't in a backup.
- **An account deleted after the backup was made comes back with it.** Delete it again first (WP-51 still has to say how).

`npm run test:backup` makes and restores one with made-up accounts.

## Working on it

Needs Docker, for a Postgres that is only for the tests, kept in memory.

```shell
npm ci --ignore-scripts
npm run db        # start it, on this computer's port 54329
npm test
npm run db:stop   # stop it, which also removes it
```

`TEST_DATABASE_URL` points the tests at another Postgres. They make and drop their own databases and roles, so never
point it at one that holds real data.
