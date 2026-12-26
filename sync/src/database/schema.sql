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

-- A second wall: even a query that forgets its "where account =" only ever finds the account set by asAccount
alter table accounts enable row level security;
alter table entries enable row level security;
drop policy if exists own_account on accounts;
drop policy if exists own_entries on entries;
create policy own_account on accounts to sync_app
  using (id = nullif(current_setting('sync.account', true), '')::uuid);
create policy own_entries on entries to sync_app
  using (account = nullif(current_setting('sync.account', true), '')::uuid);

grant select, update (last, bytes) on accounts to sync_app;
grant select, insert on entries to sync_app;
