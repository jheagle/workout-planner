#!/bin/sh
# One backup of the database into /backups, locked before it's written. It can only be opened with the key that belongs to
# BACKUP_KEY, and that one isn't on the server.
set -euo pipefail
umask 077

[ -n "${PGPASSWORD:-}" ] || { echo 'Set BACKUP_PASSWORD in .env first (README.md, "Backups")' >&2; exit 1; }
# A secret key here would undo it all
case "${BACKUP_KEY:-}" in
  age1*) ;;
  *) echo 'Set BACKUP_KEY in .env first, the one that starts with age1 (README.md, "Backups")' >&2; exit 1 ;;
esac

name="sync-$(date -u +%Y-%m-%dT%H-%M-%SZ).dump.age"
trap 'rm -f "/backups/$name.part"' EXIT
# Who was signed in isn't kept: a restore would sign a lost phone in again
pg_dump --format=custom --exclude-table-data=sessions --exclude-table-data=sign_in_links \
  | age --encrypt --recipient "$BACKUP_KEY" > "/backups/$name.part"
# Only a whole one gets its name
mv "/backups/$name.part" "/backups/$name"
echo "$name"
