-- The sync server's tables. It stores sealed entries it has no key for (WP/security-design, D4).
-- Run by the owner of the database (applySchema). The server itself signs in as a member of sync_app, which can't
-- change the tables, and can't change or remove an entry or a locked key, except by deleting the whole account.

do $$ begin
  create role sync_app nologin;
exception when duplicate_object or unique_violation then null;
end $$;

create table if not exists accounts (
  id uuid primary key,
  -- In lowercase (readEmail)
  email text not null unique,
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

create table if not exists recovery_locks (
  -- One each: an account has one data key, and the first device to send it decides which
  account uuid primary key references accounts (id) on delete cascade,
  -- The data key, sealed with a key made from the recovery key. Neither of those ever comes here
  iv bytea not null check (octet_length(iv) = 12),
  data bytea not null check (octet_length(data) = 48),
  created_at timestamptz not null default now()
);

create table if not exists passphrase_locks (
  -- One each, for someone whose passkey can't open the data (WP-42). A new passphrase takes its place
  account uuid primary key references accounts (id) on delete cascade,
  -- How Argon2id stretched the passphrase: another device needs the same. Memory in KiB
  salt bytea not null check (octet_length(salt) = 16),
  memory integer not null check (memory >= 19456),
  passes integer not null check (passes >= 2),
  -- The data key, sealed with what came out. The passphrase never comes here, but someone with this row can guess at it
  iv bytea not null check (octet_length(iv) = 12),
  data bytea not null check (octet_length(data) = 48),
  created_at timestamptz not null default now()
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
-- Signed in on a computer that others use too: it ends after hours (lifetimes.ts)
alter table sessions add column if not exists is_shared boolean not null default false;

create table if not exists passkeys (
  -- The id its maker gave it. Only the passkey itself can sign for it, so the id is no secret
  id bytea primary key check (octet_length(id) between 1 and 1023),
  account uuid not null references accounts (id) on delete cascade,
  public_key bytea not null check (octet_length(public_key) <= 2048),
  -- How often it was used, for the few that count
  counter bigint not null,
  -- The data key again, sealed with a secret that only this passkey can make. Without one, it only signs in
  iv bytea check (octet_length(iv) = 12),
  data bytea check (octet_length(data) = 48),
  created_at timestamptz not null default now(),
  last_used timestamptz,
  check ((iv is null) = (data is null))
);
create index if not exists passkeys_account on passkeys (account);

create table if not exists sign_in_links (
  -- SHA-256 of the token in the link, like a session's
  token_hash bytea primary key check (octet_length(token_hash) = 32),
  -- The same of the request, which only the device that asked has, and of that with the code
  request_hash bytea not null unique check (octet_length(request_hash) = 32),
  code_hash bytea not null check (octet_length(code_hash) = 32),
  wrong_tries integer not null default 0,
  email text not null,
  created_at timestamptz not null default now(),
  -- Kept for the hour anyway, to count them
  is_used boolean not null default false
);

create table if not exists plans_made (
  -- When the last plans were made, for how soon the next one can be. Nothing of the plan itself
  account uuid not null references accounts (id) on delete cascade,
  id uuid not null,
  made_at timestamptz not null default now(),
  primary key (account, id)
);

-- What the AI planner cost, in millionths of a US dollar: by account, and of everyone together. That one names nobody, and
-- stays when an account is deleted, since the money is still spent
create table if not exists account_plan_costs (
  account uuid not null references accounts (id) on delete cascade,
  month date not null,
  micros bigint not null check (micros >= 0),
  primary key (account, month)
);
create table if not exists plan_costs (
  month date primary key,
  micros bigint not null check (micros >= 0)
);

-- A second wall: even a query that forgets its "where account =" only ever finds the account set by asAccount
alter table accounts enable row level security;
alter table entries enable row level security;
alter table recovery_locks enable row level security;
alter table passphrase_locks enable row level security;
alter table sessions enable row level security;
alter table passkeys enable row level security;
alter table sign_in_links enable row level security;
alter table plans_made enable row level security;
-- No policy or grant for these two: the server only gets at them through reserve_plan_cost and settle_plan_cost
alter table account_plan_costs enable row level security;
alter table plan_costs enable row level security;
drop policy if exists own_account on accounts;
drop policy if exists own_entries on entries;
create policy own_account on accounts to sync_app
  using (id = nullif(current_setting('sync.account', true), '')::uuid);
create policy own_entries on entries to sync_app
  using (account = nullif(current_setting('sync.account', true), '')::uuid);
drop policy if exists own_recovery_lock on recovery_locks;
create policy own_recovery_lock on recovery_locks to sync_app
  using (account = nullif(current_setting('sync.account', true), '')::uuid);

drop policy if exists own_passphrase_lock on passphrase_locks;
create policy own_passphrase_lock on passphrase_locks to sync_app
  using (account = nullif(current_setting('sync.account', true), '')::uuid);

drop policy if exists own_passkeys on passkeys;
create policy own_passkeys on passkeys to sync_app
  using (account = nullif(current_setting('sync.account', true), '')::uuid);

drop policy if exists own_plans_made on plans_made;
create policy own_plans_made on plans_made to sync_app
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
-- Not update or delete: with another key in its place, nobody could open the account's data
grant select, insert on recovery_locks to sync_app;
-- This one can change or go: the recovery key still opens the data
grant select, insert, update, delete on passphrase_locks to sync_app;
grant select, insert, update (last_used), delete on sessions to sync_app;
-- Another key can't take a passkey's place: that's a new passkey
grant select, insert, update (counter, last_used), delete on passkeys to sync_app;
grant select, insert, delete on plans_made to sync_app;

-- Signing in happens before there's an account to look at, so it goes through these. They run as the owner: the
-- server can't read the links or anyone's email address, and only a link or a code that works gets an account, or makes one

-- Keep a new link, unless that address, or everyone together, had too many in the last hour
create or replace function add_sign_in_link(
  new_token bytea, new_request bytea, new_code bytea, new_email text, per_email integer, in_all integer
) returns boolean
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  -- One at a time, so two requests can't both be the last one allowed
  perform pg_advisory_xact_lock(hashtext('sign_in_links'));
  delete from sign_in_links where created_at < now() - interval '1 hour';
  if (select count(*) from sign_in_links) >= in_all
    or (select count(*) from sign_in_links where email = new_email) >= per_email then
    return false;
  end if;
  insert into sign_in_links (token_hash, request_hash, code_hash, email) values (new_token, new_request, new_code, new_email);
  return true;
end $$;

-- Use up all of an address's links and codes, and give its account. The first time, that's a new one. Only for the two below
create or replace function finish_sign_in(found_email text) returns table (account uuid, email text)
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  update sign_in_links as links set is_used = true where links.email = found_email;
  insert into accounts (id, email) values (gen_random_uuid(), found_email) on conflict on constraint accounts_email_key do nothing;
  return query select accounts.id, accounts.email from accounts where accounts.email = found_email;
end $$;

create or replace function use_sign_in_link(used_hash bytea, minutes integer) returns table (account uuid, email text)
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  found_email text;
begin
  perform pg_advisory_xact_lock(hashtext('sign_in_links'));
  select links.email into found_email from sign_in_links as links
    where links.token_hash = used_hash and not links.is_used and links.created_at >= now() - make_interval(mins => minutes);
  if found_email is not null then
    return query select * from finish_sign_in(found_email);
  end if;
end $$;

create or replace function use_sign_in_code(used_request bytea, used_code bytea, minutes integer, most_tries integer)
returns table (account uuid, email text)
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  found_link sign_in_links;
begin
  perform pg_advisory_xact_lock(hashtext('sign_in_links'));
  select * into found_link from sign_in_links as links
    where links.request_hash = used_request and not links.is_used and links.wrong_tries < most_tries
      and links.created_at >= now() - make_interval(mins => minutes);
  if found_link.code_hash = used_code then
    return query select * from finish_sign_in(found_link.email);
  else
    update sign_in_links as links set wrong_tries = links.wrong_tries + 1 where links.request_hash = used_request;
  end if;
end $$;

-- The passkey with an id, before anyone knows whose it is. The server checks its signature before it tells anyone
create or replace function find_passkey(used_id bytea)
returns table (account uuid, email text, public_key bytea, counter bigint, iv bytea, data bytea)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select passkeys.account, accounts.email, passkeys.public_key, passkeys.counter, passkeys.iv, passkeys.data
    from passkeys join accounts on accounts.id = passkeys.account where passkeys.id = used_id
$$;

-- Delete the account set by asAccount, with everything kept for it. A function, so the server can remove a whole account but
-- not one entry of it, which the devices would only notice as a gap
create or replace function delete_own_account() returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  found_email text;
begin
  -- The other tables refer to it, and go with it. The links only have the address
  delete from accounts where id = nullif(current_setting('sync.account', true), '')::uuid returning accounts.email into found_email;
  delete from sign_in_links as links where links.email = found_email;
end $$;

-- Remove what no sign-in can use any more, of every account: links after an hour, which have the address of people who may never
-- have finished, and sessions that ran out. The times are here and not asked for, so the server can't end a session that
-- still works. They're the same as in lifetimes.ts (clearOldSignIns.test.ts)
create or replace function clear_old_sign_ins() returns void
language sql security definer set search_path = pg_catalog, public, pg_temp as $$
  delete from sign_in_links where created_at < now() - interval '1 hour';
  delete from sessions where last_used < now() - interval '30 days' or created_at < now() - interval '180 days'
    or (is_shared and created_at < now() - interval '12 hours')
$$;

-- Put money aside for the account set by asAccount, unless that goes over its cap or everyone's in this month (UTC). Then
-- nothing changes, and full_cap says which one
create or replace function reserve_plan_cost(asked bigint, account_cap bigint, app_cap bigint, out month date, out full_cap text)
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  asking uuid := nullif(current_setting('sync.account', true), '')::uuid;
begin
  if asking is null or asked is null or asked < 0 then
    raise exception 'an account and an amount are needed';
  end if;
  month := date_trunc('month', now() at time zone 'utc')::date;
  -- One at a time, so two requests can't both take the last of it
  perform pg_advisory_xact_lock(hashtext('plan_costs'));
  if asked + coalesce((select costs.micros from account_plan_costs as costs where costs.account = asking and costs.month = reserve_plan_cost.month), 0) > account_cap then
    full_cap := 'account';
  elsif asked + coalesce((select costs.micros from plan_costs as costs where costs.month = reserve_plan_cost.month), 0) > app_cap then
    full_cap := 'app';
  else
    insert into account_plan_costs as costs values (asking, month, asked)
      on conflict on constraint account_plan_costs_pkey do update set micros = costs.micros + asked;
    insert into plan_costs as costs values (month, asked)
      on conflict on constraint plan_costs_pkey do update set micros = costs.micros + asked;
  end if;
end $$;

-- Count what a request really cost, in place of what was put aside for it. When the account is gone, only in the total
create or replace function settle_plan_cost(reserved_month date, reserved bigint, spent bigint) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if reserved is null or spent is null or reserved < 0 or spent < 0 then
    raise exception 'two amounts are needed';
  end if;
  update account_plan_costs as costs set micros = greatest(0, costs.micros - reserved + spent)
    where costs.account = nullif(current_setting('sync.account', true), '')::uuid and costs.month = reserved_month;
  update plan_costs as costs set micros = greatest(0, costs.micros - reserved + spent) where costs.month = reserved_month;
end $$;

revoke execute on function reserve_plan_cost, settle_plan_cost, clear_old_sign_ins, delete_own_account, find_passkey, add_sign_in_link, finish_sign_in, use_sign_in_link, use_sign_in_code from public;
grant execute on function reserve_plan_cost, settle_plan_cost, clear_old_sign_ins, delete_own_account, find_passkey, add_sign_in_link, use_sign_in_link, use_sign_in_code to sync_app;
