# The test server

The app with accounts, behind HTTPS. Anyone with the address can open it, but only people we list can sign in (`TESTERS`), and
search engines are told to leave it out. Only for made-up workouts: real accounts wait for a server of their own, with backups
(WP-36). The server needs Docker and Caddy, and the domain has to point at it first: Caddy gets the HTTPS certificate by itself,
but only then.

Below, `user@server` is the server and `test.example` the domain.

## Set it up, once

1. **The sync server.** On the server, in `/srv/workout-planner` (yours, not root's):

   ```shell
   git clone https://github.com/jheagle/workout-planner.git source
   mkdir site
   cd source/sync
   ```

   Put the `.env` file there (README.md, "Running it"), with `APP_ADDRESS=https://test.example`. Then start it, which also makes the
   network Caddy needs: `docker compose up -d --build --wait server`
2. **The app.** At home, from the repo's root:

   ```shell
   npm ci --ignore-scripts && npm run data:logging
   cd web && npm ci --ignore-scripts
   VITE_SYNC_SERVER=/sync npm run build
   rsync -rt --delete --chmod=D755,F644 dist/ user@server:/srv/workout-planner/site/
   ```

3. **Caddy.** Copy its `Caddyfile`, `compose.yaml` and `.env` first, to go back to. Then:
   - In `compose.yaml`, mount `/srv/workout-planner/site` at `/srv/workout-planner` (read-only), add the external network
     `workout-planner-internal`, and pass on `WORKOUT_TEST_SITE`.
   - In `.env`, set it to the domain.
   - Add `deploy/Caddyfile` to the end of the `Caddyfile`.
   - Check before anything restarts: `docker compose run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile`
   - `docker compose up -d`. The other sites on it are away for a few seconds.

## Check it

- `https://test.example/sync/session` answers `{"email":null}`, and `https://test.example/sync/entries` answers 401.
- Ask for a code in Settings, read it on the server (README.md, "Running it"), and sign in.
- With a key for the plans, `docker compose logs server` says `plans on`. `docker compose ps` shows `way-out` running.
- When someone gives a reference from the app, like `7F3-K2Q`: `docker compose logs server | grep 7F3-K2Q`. The last 30 MB or so is kept.
- The app is sent compressed: `curl -sI --compressed https://test.example/` shows a `content-encoding`.
- The other sites still work.

## Update it

On the server: `git pull`, then `docker compose up -d --build --wait server` in `source/sync`. At home: step 2 again.

## Take it away

Put Caddy's three files back and `docker compose up -d` there. Then, in `source/sync`, `docker compose down -v`: that deletes the
accounts and everything in them for good.
