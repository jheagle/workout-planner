#!/bin/bash
# Makes a backup of made-up accounts and restores it, with compose.yaml as it is, next to anything that runs already:
# npm run test:backup. Needs Docker. Everything it makes is its own, and gone at the end.
set -euo pipefail
cd "$(dirname "$0")/.."

work="$(mktemp -d)"
export COMPOSE_PROJECT_NAME="sync-backup-test-$$" COMPOSE_ENV_FILES="$work/env"
compose() { docker compose --progress quiet "$@"; }
trap 'compose --profile backup down -v --remove-orphans > /dev/null 2>&1; rm -rf "$work"' EXIT

fail() { echo "FAILED: $1" >&2; exit 1; }
sql() { compose exec -T database psql -XAtq -v ON_ERROR_STOP=1 -d sync "$@"; }
# Everything that should come back, as text. The two "restrict" lines are different each time
everything() {
  compose exec -T database pg_dump -d sync --exclude-table-data=sessions --exclude-table-data=sign_in_links | grep -v '^\\\(un\)\?restrict '
}
# The same inside the backup's own container, to get at the copies
inside() { compose run --rm -T --entrypoint sh backup -c "$1"; }
refuses() { # <what it is> <backup> <key file> <what it says>
  if compose run --rm -T restore "$2" < "$3" > "$work/said" 2>&1; then fail "$1 was restored"; fi
  grep -q "$4" "$work/said" || { cat "$work/said" >&2; fail "$1 was refused for another reason"; }
  echo "ok: $1 is refused"
}
is_empty() { [ "$(sql -c "select count(*) from pg_class where relnamespace = 'public'::regnamespace")" = 0 ]; }

printf '%s\n' OWNER_PASSWORD=owner SERVER_PASSWORD=server BACKUP_PASSWORD=backup APP_ADDRESS=https://app.example \
  TESTERS=ann@example.com > "$work/env"
compose build -q setup backup
for key in key other; do docker run --rm workout-planner-backup age-keygen > "$work/$key" 2> /dev/null; done
echo "BACKUP_KEY=$(sed -n 's/^# public key: //p' "$work/key")" >> "$work/env"

compose up -d --wait database
compose run --rm -T setup > /dev/null
sql << 'SQL'
insert into accounts (id, email, last, bytes)
  select gen_random_uuid(), 'person' || n || '@example.com', 50, 50000 from generate_series(1, 20) n;
insert into entries (account, place, device, number, iv, data)
  select id, n, id, n, decode(substr(md5(n::text), 1, 24), 'hex'), decode(repeat(md5(email || n), 60), 'hex')
  from accounts, generate_series(1, 50) n;
insert into recovery_locks (account, iv, data)
  select id, decode(substr(md5(email), 1, 24), 'hex'), decode(repeat(md5(email), 3), 'hex') from accounts;
insert into sessions (token_hash, account) select sha256(email::bytea), id from accounts;
SQL
everything > "$work/before"
grep -q person20@example.com "$work/before" || fail 'the made-up accounts are not there'

if compose exec -T -e PGPASSWORD=backup database psql -Xq -h 127.0.0.1 -U sync_backup -d sync -c 'delete from accounts' 2> /dev/null; then
  fail 'the role for backups can change something'
fi
echo 'ok: the role for backups changes nothing'

name="$(compose run --rm -T backup)"
inside "! grep -q -e example.com -e PGDMP /backups/$name" || fail 'the backup can be read without the key'
echo 'ok: a backup is made, and locked'
if compose run --rm -T -e PGPASSWORD=wrong backup > /dev/null 2>&1; then fail 'a failed backup looks like a good one'; fi
[ "$(inside 'ls /backups')" = "$name" ] || fail 'a failed backup left something behind'
echo 'ok: a failed backup says so, and leaves nothing'

refuses 'a database with something in it' "$name" "$work/key" 'something in it already'
# The server is lost: an empty database, and only the copies are left
compose rm -sf database > /dev/null 2>&1
docker volume rm "${COMPOSE_PROJECT_NAME}_database" > /dev/null
compose up -d --wait database
is_empty || fail 'the new database is not empty'

inside "cd /backups && head -c 20000 $name > half && { head -c 20000 $name; printf X; tail -c +20002 $name; } > damaged"
refuses 'half a copy' half "$work/key" "Couldn't open it"
refuses 'a damaged copy' damaged "$work/key" "Couldn't open it"
refuses 'another key' "$name" "$work/other" "Couldn't open it"
is_empty || fail 'a refused copy left something in the database'

compose run --rm -T restore "$name" < "$work/key" > /dev/null
everything > "$work/after"
diff "$work/before" "$work/after" > /dev/null || fail 'what came back is not the same'
[ "$(sql -c 'select count(*) from sessions')" = 0 ] || fail 'someone is still signed in'
# As a real start does: it makes the roles again, and changes nothing else
compose run --rm -T setup > /dev/null
everything | diff "$work/before" - > /dev/null || fail 'the setup changed something after the restore'
echo 'ok: everything came back the same, and nobody is signed in'
