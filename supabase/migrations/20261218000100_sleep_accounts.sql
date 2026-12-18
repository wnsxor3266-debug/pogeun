-- The existence of a row means the user opted into cloud sync. Never create
-- one from an auth trigger. Erasing it removes both the snapshot and consent.
begin;

create schema pogeun_private;
revoke all on schema pogeun_private from public, anon, authenticated;

create function pogeun_private.is_integer_between(val jsonb, lo bigint, hi bigint)
returns boolean
language sql immutable
set search_path = ''
as $$
  select case when jsonb_typeof(val) = 'number'
    then val::numeric between lo and hi and val::numeric = trunc(val::numeric)
    else false end;
$$;

create function pogeun_private.valid_logs(entries jsonb)
returns boolean
language plpgsql immutable strict
set search_path = ''
as $$
declare
  entry jsonb;
  keys constant text[] := array['date', 'bedTime', 'wakeTime', 'quality', 'durationMinutes', 'score'];
  day text;
  clock_pattern constant text := '^([01][0-9]|2[0-3]):[0-5][0-9]$';
begin
  if jsonb_typeof(entries) <> 'array' then return false; end if;
  for entry in select value from jsonb_array_elements(entries) loop
    if jsonb_typeof(entry) <> 'object' then return false; end if;
    if not (entry ?& keys) or entry - keys <> '{}'::jsonb then return false; end if;

    day := entry->>'date';
    if jsonb_typeof(entry->'date') <> 'string'
      or day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or left(day, 4) = '0000'
      or jsonb_typeof(entry->'bedTime') <> 'string' or entry->>'bedTime' !~ clock_pattern
      or jsonb_typeof(entry->'wakeTime') <> 'string' or entry->>'wakeTime' !~ clock_pattern
      or not pogeun_private.is_integer_between(entry->'quality', 1, 5)
      or not pogeun_private.is_integer_between(entry->'durationMinutes', 1, 1440)
      or not pogeun_private.is_integer_between(entry->'score', 0, 100)
    then return false; end if;

    -- Validate real calendar dates without depending on the server's DateStyle.
    perform make_date(left(day, 4)::int, substr(day, 6, 2)::int, right(day, 2)::int);
  end loop;
  return (select count(distinct value->>'date') from jsonb_array_elements(entries))
         = jsonb_array_length(entries);
exception when datetime_field_overflow then
  return false;
end;
$$;

create function pogeun_private.valid_plan(plan jsonb)
returns boolean
language plpgsql immutable strict
set search_path = ''
as $$
begin
  if jsonb_typeof(plan) <> 'object' then return false; end if;
  if plan - array['bedtime', 'latency', 'cycles'] <> '{}'::jsonb
    or not pogeun_private.is_integer_between(plan->'bedtime', -8640000000000000, 8640000000000000)
    or not pogeun_private.is_integer_between(plan->'latency', 0, 120)
    or not pogeun_private.is_integer_between(plan->'cycles', 3, 6)
  then return false; end if;

  -- Both endpoints must be representable as a JS Date in milliseconds.
  return (plan->>'bedtime')::numeric
       + ((plan->>'latency')::numeric + (plan->>'cycles')::numeric * 90) * 60000
       <= 8640000000000000;
end;
$$;

-- A signed JWT can outlive a revoked session. Bind all access to the actual
-- session and verified email in Auth, never to a caller-supplied member ID.
create function pogeun_private.member_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select u.id
  from auth.users as u
  join auth.sessions as s on s.user_id = u.id
  where u.id = (select auth.uid())
    and u.email_confirmed_at is not null
    and u.deleted_at is null
    and u.is_anonymous is false
    and s.id = (select (auth.jwt()->>'session_id')::uuid)
    and (s.not_after is null or s.not_after > statement_timestamp());
$$;

revoke all on all functions in schema pogeun_private from public, anon, authenticated;
grant usage on schema pogeun_private to authenticated;
grant execute on function pogeun_private.member_id() to authenticated;

-- Revisions are opaque, not a per-user counter. Never reuse an erased
-- snapshot's revision when the same member later opts back in.
create sequence pogeun_private.sleep_revision_seq as integer no cycle;
revoke all on sequence pogeun_private.sleep_revision_seq from public, anon, authenticated;

create table public.sleep_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null check (revision > 0),
  logs jsonb not null check (pogeun_private.valid_logs(logs)),
  plan jsonb check (plan is null or pogeun_private.valid_plan(plan)),
  consent_at timestamptz not null default statement_timestamp(),
  consent_version text not null check (consent_version = 'v1'),
  updated_at timestamptz not null default statement_timestamp()
);

alter table public.sleep_accounts enable row level security;
revoke all on table public.sleep_accounts from public, anon, authenticated;
grant select on table public.sleep_accounts to authenticated;
create policy read_own_sleep_account on public.sleep_accounts for select to authenticated
  using (user_id = (select pogeun_private.member_id()));

-- An empty RLS result alone cannot distinguish "never opted in" from a
-- revoked session. Report the latter explicitly and keep RLS on for reads.
create function public.read_sleep_account()
returns setof public.sleep_accounts
language plpgsql stable security invoker
set search_path = ''
as $$
declare
  member uuid := pogeun_private.member_id();
begin
  if member is null then
    raise sqlstate '42501' using message = 'verified_session_required';
  end if;
  return query select s.* from public.sleep_accounts as s where s.user_id = member;
end;
$$;

create function public.save_sleep_account(
  p_revision integer, p_logs jsonb, p_plan jsonb, p_consent_version text
)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  member uuid := pogeun_private.member_id();
  next_revision integer;
begin
  if member is null then
    raise sqlstate '42501' using message = 'verified_session_required';
  end if;
  if p_consent_version is distinct from 'v1' then
    raise sqlstate '22023' using message = 'sync_consent_required';
  end if;

  -- Compare-and-swap in one statement. A stale update must never recreate
  -- a snapshot after the user has erased it on a different device.
  if p_revision = 0 then
    insert into public.sleep_accounts (user_id, revision, logs, plan, consent_version)
    values (member, nextval('pogeun_private.sleep_revision_seq'), p_logs,
            nullif(p_plan, 'null'::jsonb), p_consent_version)
    on conflict (user_id) do nothing
    returning revision into next_revision;
  else
    update public.sleep_accounts
      set logs = p_logs, plan = nullif(p_plan, 'null'::jsonb),
          revision = nextval('pogeun_private.sleep_revision_seq'), updated_at = statement_timestamp()
      where user_id = member and revision = p_revision
    returning revision into next_revision;
  end if;

  if not found then
    raise sqlstate '40001' using message = 'sleep_revision_conflict';
  end if;
  return next_revision;
exception when check_violation or not_null_violation then
  -- Do not include an entire row of sensitive data in a PostgREST response.
  raise sqlstate '22023' using message = 'invalid_sleep_data';
end;
$$;

create function public.erase_sleep_account(p_revision integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  member uuid := pogeun_private.member_id();
begin
  if member is null then
    raise sqlstate '42501' using message = 'verified_session_required';
  end if;
  delete from public.sleep_accounts where user_id = member and revision = p_revision;
  if not found then
    raise sqlstate '40001' using message = 'sleep_revision_conflict';
  end if;
end;
$$;

create function public.delete_pogeun_account()
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  member uuid := pogeun_private.member_id();
  deadline timestamptz := statement_timestamp() - interval '5 minutes';
begin
  if member is null then
    raise sqlstate '42501' using message = 'verified_session_required';
  end if;
  -- A recovery link or email confirmation can also create a new session.
  -- Require a password-authenticated session, in either Supabase AMR format.
  delete from auth.users as u
    where u.id = member
      and ((auth.jwt()->'amr') @> '[{"method":"password"}]'::jsonb
        or (auth.jwt()->'amr') @> '["password"]'::jsonb)
      and u.last_sign_in_at between deadline and statement_timestamp()
      and exists (
        select 1 from auth.sessions as s
        where s.id = (auth.jwt()->>'session_id')::uuid and s.user_id = u.id
          and s.created_at between deadline and statement_timestamp()
      );
  if not found then
    raise sqlstate '42501' using message = 'recent_sign_in_required',
      hint = 'Sign in again and delete your account within five minutes.';
  end if;
end;
$$;

revoke all on function public.read_sleep_account() from public, anon, authenticated;
revoke all on function public.save_sleep_account(integer, jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function public.erase_sleep_account(integer) from public, anon, authenticated;
revoke all on function public.delete_pogeun_account() from public, anon, authenticated;
grant execute on function public.read_sleep_account() to authenticated;
grant execute on function public.save_sleep_account(integer, jsonb, jsonb, text) to authenticated;
grant execute on function public.erase_sleep_account(integer) to authenticated;
grant execute on function public.delete_pogeun_account() to authenticated;

commit;
