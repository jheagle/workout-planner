#!/bin/sh
# Put a backup from /backups into an empty database: restore.sh <name> < the secret key. All of it or nothing.
set -euo pipefail

file="/backups/${1:?Which backup? ls /backups}"
[ -f "$file" ] || { echo "There is no $file" >&2; exit 1; }
tables="$(psql -XAtc "select count(*) from pg_class where relnamespace = 'public'::regnamespace")"
[ "$tables" = 0 ] || { echo 'This database has something in it already. Nothing was changed' >&2; exit 1; }

# The key and what's in the backup are never written to a disk here
key="$(cat)"
open() { printf '%s\n' "$key" | age --decrypt --identity - "$file"; }

# All of it is read first: a damaged or half copy, or another key, stops here
open > /dev/null || { echo "Couldn't open it: another key, or a damaged copy. Nothing was changed" >&2; exit 1; }
# The rules on the tables name this role, and roles aren't in a backup
psql -Xqc "do \$\$ begin create role sync_app nologin; exception when duplicate_object then null; end \$\$"
open | pg_restore --dbname="$PGDATABASE" --no-owner --exit-on-error --single-transaction
echo "Restored $1"
