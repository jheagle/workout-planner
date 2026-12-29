# The test server

The app with accounts, for people we list, behind HTTPS. One shared password opens the app; syncing has only its own sign-in
(`deploy/Caddyfile` says why). Only for made-up workouts: real accounts wait for a server of their own, with backups (WP-36).
The server needs Docker and Caddy, and the domain has to point at it first: Caddy gets the HTTPS certificate by itself, but only
then.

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
     `workout-planner-internal`, and pass on the three variables that `deploy/Caddyfile` names.
   - In `.env`, set them. Make the hash with `caddy hash-password` and put it in single quotes: it has `$` signs. Use a long random
     password, since there's no limit on tries.
   - Add `deploy/Caddyfile` to the end of the `Caddyfile`.
   - Check before anything restarts: `docker compose run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile`
   - `docker compose up -d`. The other sites on it are away for a few seconds.

## Check it

- Without the password, `https://test.example/` answers 401, and `https://test.example/sync/session` answers `{"email":null}`.
- With it, ask for a code in Settings, read it on the server (README.md, "Running it"), and sign in.
- The app is sent compressed: `curl -sI --compressed -u name https://test.example/` shows a `content-encoding`.
- The other sites still work.

## Update it

On the server: `git pull`, then `docker compose up -d --build --wait server` in `source/sync`. At home: step 2 again.

## Take it away

Put Caddy's three files back and `docker compose up -d` there. Then, in `source/sync`, `docker compose down -v`: that deletes the
accounts and everything in them for good.
