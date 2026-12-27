# workout-planner-sync

Keeps each account's data in step between its devices, without being able to read it. A device seals every change
before it sends it (`web/src/data/store/seal.ts`); this server stores the sealed entries in order and hands them to the
account's other devices. The design is in tm: `WP/security-design`, D4.

**Not in use yet.** Nobody can sign in: sessions are here, but not the emailed link that starts one (WP-32). There's no host
either (WP-36), so there's nothing to start.

## Requests

| | |
|---|---|
| `POST /entries` | `{ "entries": [{ "device", "number", "iv", "data" }] }`, iv and data in base64. Answers `{ "last": <place> }`. All are stored, or none. Sending the same ones again is fine |
| `GET /entries?after=<place>&limit=<n>` | `{ "entries": [{ "place", "device", "number", "iv", "data" }], "more" }`, in the order they arrived. Ask again from the last place while `more` is true |
| `DELETE /session` | Signs this device out |

An error is `{ "error": <reason> }`: 400 for a wrong request, 401 without a sign-in, 409 for a gap in a device's numbers or a
different entry under a stored one, 413 for too much (`src/entries/limits.ts`).

## What the server can see

Which account an entry belongs to, which device wrote it (a random id), its number, its size and when it arrived. Also
when each device signed in, and about which day it was last used. Never what's in an entry. Failures are reported by their code only, since a database error's text can hold what was sent.

## Sessions

Signing in gives a device a random token in a cookie that scripts can't read, and that is only sent over HTTPS and with the
app's own requests (`src/sessions/sessionCookie.ts`). The database keeps only the token's hash, so a copy of it signs nobody
in. A session ends after 30 days without use, and after 180 days in any case (`src/sessions/lifetimes.ts`). A stolen one
gets sealed entries, not what's in them.

## How accounts are kept apart

1. The account comes from the session, never from the request.
2. Every query names the account.
3. Postgres checks again (row-level security in `src/database/schema.sql`): a query that forgets the account finds nothing.
   For that, the server must sign in as a member of `sync_app`, never as the owner. That role can add entries, but not
   change or remove them. A session's row is open only to its own token and its own account.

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
