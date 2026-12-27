-- The sync server's tables. It stores sealed entries it has no key for (WP/security-design, D4).
-- Run by the owner of the database (applySchema). The server itself signs in as a member of sync_app, which can't
-- change the tables, and can't change or remove an entry.

do $$ begin
  create role sync_app nologin;
exception when duplicate_object or unique_violation then null;
end $$;

create table if not exists accounts (
  id uuid primary key,
  -- The place of its newest entry, and the room its entries take (see addEntries)
  last bigint not null default 0,
  bytes bigint not null default 0
);

create table if not exists entries (
  account uuid not null references accounts (id) on delete cascade,
  -- Counts 1, 2, 3 in the account, in the order they arrived. A device asks for what came after the last one it has
  place bigint not null,
  -- Which device wrote it, and its number there. The device needs both to open it (web/src/data/store/labels.ts)
  device uuid not null,
  number integer not null check (number > 0),
  iv bytea not null check (octet_length(iv) = 12),
  data bytea not null,
  received_at timestamptz not null default now(),
  primary key (account, place),
  unique (account, device, number)
);

create table if not exists sessions (
  -- SHA-256 of the token in the cookie. The token itself isn't kept, so a copy of this table signs nobody in
  token_hash bytea primary key check (octet_length(token_hash) = 32),
  account uuid not null references accounts (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Right to about a day (findSession)
  last_used timestamptz not null default now()
);
create index if not exists sessions_account on sessions (account);

-- A second wall: even a query that forgets its "where account =" only ever finds the account set by asAccount
alter table accounts enable row level security;
alter table entries enable row level security;
alter table sessions enable row level security;
drop policy if exists own_account on accounts;
drop policy if exists own_entries on entries;
create policy own_account on accounts to sync_app
  using (id = nullif(current_setting('sync.account', true), '')::uuid);
create policy own_entries on entries to sync_app
  using (account = nullif(current_setting('sync.account', true), '')::uuid);

-- A session is found by its token before anyone knows whose it is, so its hash opens that one row: to find it, keep it
-- going or end it, but not to add one
drop policy if exists own_sessions on sessions;
drop policy if exists find_session on sessions;
drop policy if exists keep_session on sessions;
drop policy if exists end_session on sessions;
create policy own_sessions on sessions to sync_app
  using (account = nullif(current_setting('sync.account', true), '')::uuid);
create policy find_session on sessions for select to sync_app
  using (token_hash = decode(nullif(current_setting('sync.session', true), ''), 'hex'));
create policy keep_session on sessions for update to sync_app
  using (token_hash = decode(nullif(current_setting('sync.session', true), ''), 'hex'));
create policy end_session on sessions for delete to sync_app
  using (token_hash = decode(nullif(current_setting('sync.session', true), ''), 'hex'));

grant select, update (last, bytes) on accounts to sync_app;
grant select, insert on entries to sync_app;
grant select, insert, update (last_used), delete on sessions to sync_app;
