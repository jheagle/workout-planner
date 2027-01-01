# Makes and restores the database's backups (README.md, "Backups"). The same Postgres as the database, with age to lock them
FROM postgres:18-alpine
RUN apk add --no-cache age && install -d -o postgres -g postgres -m 700 /backups
COPY backup.sh restore.sh /usr/local/bin/
USER postgres
ENTRYPOINT []
CMD ["sh", "/usr/local/bin/backup.sh"]
