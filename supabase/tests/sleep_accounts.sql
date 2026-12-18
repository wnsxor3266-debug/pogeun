-- Run only in a disposable local Supabase database as postgres after migrating:
-- psql -X -v ON_ERROR_STOP=1 -f supabase/tests/sleep_accounts.sql
-- IDs, accounts and JWT claims are generated here. No existing identity is used.
begin;

-- nextval normally persists beyond rollback. A transactional restart keeps
-- these test allocations isolated and restores the original state at rollback.
alter sequence pogeun_private.sleep_revision_seq restart with 1001;

do $fixtures$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  unverified uuid := gen_random_uuid();
  a_session uuid := gen_random_uuid();
  b_session uuid := gen_random_uuid();
  old_session uuid := gen_random_uuid();
  expired_session uuid := gen_random_uuid();
  unverified_session uuid := gen_random_uuid();
  password_claim jsonb := jsonb_build_array(jsonb_build_object('method', 'password',
    'timestamp', extract(epoch from now())::bigint));
begin
  insert into auth.users(id, email, email_confirmed_at, last_sign_in_at)
    values (a, a || '@example.invalid', now(), now()),
           (b, b || '@example.invalid', now(), now() - interval '1 hour'),
           (unverified, unverified || '@example.invalid', null, now());
  insert into auth.sessions(id, user_id, created_at)
    values (a_session, a, now()), (b_session, b, now()),
           (old_session, a, now() - interval '6 minutes'),
           (unverified_session, unverified, now());

  insert into auth.sessions(id, user_id, created_at, not_after)
    values (expired_session, a, now() - interval '2 minutes', now() - interval '1 minute');
  perform set_config('fixture.a', jsonb_build_object('sub',a,'session_id',a_session,
    'amr',password_claim)::text, true);
  perform set_config('fixture.b', jsonb_build_object('sub',b,'session_id',b_session,
    'amr',password_claim)::text, true);
  perform set_config('fixture.old', jsonb_build_object('sub',a,'session_id',old_session,
    'iat',extract(epoch from now())::int,'amr',password_claim)::text, true);
  perform set_config('fixture.expired', jsonb_build_object('sub',a,'session_id',expired_session,
    'amr',password_claim)::text, true);
  perform set_config('fixture.recovery', jsonb_build_object('sub',a,'session_id',a_session,
    'amr','[{"method":"recovery"}]'::jsonb)::text, true);
  perform set_config('fixture.missing_amr', jsonb_build_object('sub',a,'session_id',a_session)::text, true);
  perform set_config('fixture.unverified', jsonb_build_object('sub',unverified,'session_id',unverified_session)::text, true);
  perform set_config('fixture.wrong_session', jsonb_build_object('sub',a,'session_id',b_session)::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
end;
$fixtures$;

set local role anon;
do $anon$
begin
  if has_table_privilege(current_user, 'public.sleep_accounts', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
    or has_function_privilege(current_user, 'public.read_sleep_account()', 'EXECUTE')
    or has_function_privilege(current_user, 'public.save_sleep_account(integer,jsonb,jsonb,text)', 'EXECUTE')
    or has_function_privilege(current_user, 'public.erase_sleep_account(integer)', 'EXECUTE')
    or has_function_privilege(current_user, 'public.delete_pogeun_account()', 'EXECUTE')
  then raise exception 'anonymous access allowed'; end if;
end;
$anon$;

set local role authenticated;
do $save$
<<save_fixture>>
declare
  entry jsonb := '{"date":"2024-02-29","bedTime":"23:15","wakeTime":"06:45","quality":5,"durationMinutes":450,"score":100}';
  logs jsonb := jsonb_build_array(entry);
  plan jsonb := '{"bedtime":1735657200000,"latency":15,"cycles":5}';
  initial_consent timestamptz;
  first_revision integer;
  bad jsonb;
  version text;
begin
  perform set_config('request.jwt.claims', current_setting('fixture.a'), true);
  if not has_table_privilege(current_user, 'public.sleep_accounts', 'SELECT')
     or has_table_privilege(current_user, 'public.sleep_accounts', 'INSERT,UPDATE,DELETE,TRUNCATE')
     or has_sequence_privilege(current_user, 'pogeun_private.sleep_revision_seq', 'SELECT,USAGE,UPDATE')
  then raise exception 'unexpected member privileges'; end if;
  if exists (select 1 from public.sleep_accounts) or exists (select 1 from public.read_sleep_account()) then
    raise exception 'registration created sleep data without consent';
  end if;

  foreach version in array array[null, '', 'v2'] loop
    begin
      perform public.save_sleep_account(0, logs, plan, version);
      raise exception 'missing or incorrect consent accepted';
    exception when sqlstate '22023' then
      if sqlerrm <> 'sync_consent_required' then raise; end if;
    end;
  end loop;

  foreach bad in array array[
    null::jsonb, 'null'::jsonb, '{}'::jsonb, '[null]'::jsonb, '[1]'::jsonb, logs || logs,
    jsonb_build_array(entry - 'quality'), jsonb_build_array(entry || '{"extra":true}'),
    jsonb_build_array(entry || '{"date":"2025-02-29"}'), jsonb_build_array(entry || '{"date":"2024-2-9"}'),
    jsonb_build_array(entry || '{"bedTime":"24:00"}'), jsonb_build_array(entry || '{"wakeTime":"07:60"}'),
    jsonb_build_array(entry || '{"wakeTime":null}'), jsonb_build_array(entry || '{"quality":"5"}'),
    jsonb_build_array(entry || '{"quality":0}'), jsonb_build_array(entry || '{"quality":6}'),
    jsonb_build_array(entry || '{"quality":2.5}'), jsonb_build_array(entry || '{"durationMinutes":0}'),
    jsonb_build_array(entry || '{"durationMinutes":1441}'), jsonb_build_array(entry || '{"score":101}'),
    jsonb_build_array(entry || '{"score":-1}'), jsonb_build_array(entry || '{"score":null}')
  ] loop
    begin
      perform public.save_sleep_account(0, bad, plan, 'v1');
      raise exception 'invalid logs accepted';
    exception when sqlstate '22023' then
      if sqlerrm <> 'invalid_sleep_data' then raise; end if;
    end;
  end loop;

  foreach bad in array array[
    '[]'::jsonb, '{}'::jsonb, plan - 'cycles', plan || '{"extra":1}',
    plan || '{"bedtime":"1"}', plan || '{"bedtime":1.5}', plan || '{"bedtime":8640000000000000}',
    plan || '{"cycles":2}', plan || '{"cycles":7}', plan || '{"latency":-1}',
    plan || '{"latency":121}', plan || '{"latency":null}'
  ] loop
    begin
      perform public.save_sleep_account(0, logs, bad, 'v1');
      raise exception 'invalid plan accepted';
    exception when sqlstate '22023' then
      if sqlerrm <> 'invalid_sleep_data' then raise; end if;
    end;
  end loop;

  first_revision := public.save_sleep_account(0, logs, plan, 'v1');
  if first_revision is null or first_revision <= 0 then
    raise exception 'first revision must be positive';
  end if;
  select s.consent_at into strict initial_consent from public.read_sleep_account() s
    where s.user_id = auth.uid() and s.logs = save_fixture.logs and s.plan = save_fixture.plan
      and s.revision = first_revision and s.consent_version = 'v1';
  begin
    perform public.save_sleep_account(0, '[]', null, 'v1');
    raise exception 'duplicate create succeeded';
  exception when sqlstate '40001' then null;
  end;
  begin
    update public.sleep_accounts set logs = '[]';
    raise exception 'direct write succeeded';
  exception when insufficient_privilege then null;
  end;
  perform set_config('fixture.consent', initial_consent::text, true);
  perform set_config('fixture.first_revision', first_revision::text, true);
end;
$save$;

do $update$
declare
  current_row public.sleep_accounts;
  first_revision integer := current_setting('fixture.first_revision')::int;
  updated_revision integer;
begin
  updated_revision := public.save_sleep_account(first_revision, '[]', 'null', 'v1');
  if updated_revision is null or updated_revision <= first_revision then
    raise exception 'unexpected update revision';
  end if;
  begin
    perform public.save_sleep_account(first_revision, '[]', null, 'v1');
    raise exception 'stale update succeeded';
  exception when sqlstate '40001' then null;
  end;
  begin
    perform public.erase_sleep_account(first_revision);
    raise exception 'stale erase succeeded';
  exception when sqlstate '40001' then null;
  end;
  select * into strict current_row from public.sleep_accounts;
  if current_row.revision <> updated_revision or current_row.logs <> '[]'::jsonb or current_row.plan is not null
    or current_row.consent_at <> current_setting('fixture.consent')::timestamptz
    or current_row.updated_at < current_row.consent_at
  then raise exception 'consent or payload did not survive update as expected'; end if;
  perform set_config('fixture.updated_revision', updated_revision::text, true);
end;
$update$;

do $isolation$
declare
  claims text;
  a_revision integer := current_setting('fixture.updated_revision')::int;
  b_revision integer;
begin
  foreach claims in array array['{}', current_setting('fixture.unverified'), current_setting('fixture.wrong_session'),
    current_setting('fixture.expired')] loop
    perform set_config('request.jwt.claims', claims, true);
    if exists (select 1 from public.sleep_accounts) then raise exception 'invalid read allowed'; end if;
    begin
      perform * from public.read_sleep_account();
      raise exception 'invalid session confused with a new account';
    exception when insufficient_privilege then
      if sqlerrm <> 'verified_session_required' then raise; end if;
    end;
    begin
      perform public.save_sleep_account(0, '[]', null, 'v1');
      raise exception 'invalid session can save';
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.erase_sleep_account(a_revision);
      raise exception 'invalid session can erase';
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.delete_pogeun_account();
      raise exception 'invalid session can delete';
    exception when insufficient_privilege then null;
    end;
  end loop;

  perform set_config('request.jwt.claims', current_setting('fixture.b'), true);
  if exists (select 1 from public.sleep_accounts) or exists (select 1 from public.read_sleep_account())
    then raise exception 'B can see A'; end if;
  begin
    perform public.save_sleep_account(a_revision, '[]', null, 'v1');
    raise exception 'B can save over A';
  exception when sqlstate '40001' then null;
  end;
  begin
    perform public.erase_sleep_account(a_revision);
    raise exception 'B can erase A';
  exception when sqlstate '40001' then null;
  end;
  b_revision := public.save_sleep_account(0, '[]', null, 'v1');
  perform set_config('fixture.b_revision', b_revision::text, true);
  if (select count(*) from public.sleep_accounts) <> 1
    or (select count(*) from public.read_sleep_account()) <> 1
    or not exists (select 1 from public.read_sleep_account() where user_id = auth.uid())
  then raise exception 'B cannot read only its own account'; end if;
end;
$isolation$;

do $erase$
declare
  prior integer := current_setting('fixture.updated_revision')::int;
  fresh integer;
  stale integer;
begin
  perform set_config('request.jwt.claims', current_setting('fixture.a'), true);
  perform public.erase_sleep_account(prior);
  if exists (select 1 from public.sleep_accounts) or exists (select 1 from public.read_sleep_account())
    then raise exception 'erased data still visible'; end if;
  begin
    perform public.save_sleep_account(prior, '[]', null, 'v1');
    raise exception 'stale device restored erased data';
  exception when sqlstate '40001' then null;
  end;
  -- Old devices must not overwrite the new snapshot after consent is restored.
  fresh := public.save_sleep_account(0, '[]', null, 'v1');
  if fresh is null or fresh <= prior then raise exception 'erased revision reused'; end if;
  foreach stale in array array[current_setting('fixture.first_revision')::int, prior] loop
    begin
      perform public.save_sleep_account(stale, '[]', null, 'v1');
      raise exception 'stale device overwrote new consent';
    exception when sqlstate '40001' then null;
    end;
    begin
      perform public.erase_sleep_account(stale);
      raise exception 'stale device erased new consent';
    exception when sqlstate '40001' then null;
    end;
  end loop;
end;
$erase$;

do $reauth$
declare
  claims text;
begin
  -- Neither a stale sign-in/session pair nor a fresh email-only session is sufficient.
  foreach claims in array array[current_setting('fixture.b'), current_setting('fixture.old'),
    current_setting('fixture.recovery'), current_setting('fixture.missing_amr')] loop
    perform set_config('request.jwt.claims', claims, true);
    begin
      perform public.delete_pogeun_account();
      raise exception 'recent sign-in check bypassed';
    exception when insufficient_privilege then
      if sqlerrm <> 'recent_sign_in_required' then raise; end if;
    end;
  end loop;
  perform set_config('request.jwt.claims', current_setting('fixture.a'), true);
  perform public.delete_pogeun_account();
  begin
    perform * from public.read_sleep_account();
    raise exception 'deleted account mistaken for a new account';
  exception when insufficient_privilege then
    if sqlerrm <> 'verified_session_required' then raise; end if;
  end;
  begin
    perform public.save_sleep_account(0, '[]', null, 'v1');
    raise exception 'deleted account can still save';
  exception when insufficient_privilege then null;
  end;
end;
$reauth$;

reset role;
do $cascade$
declare
  a uuid := (current_setting('fixture.a')::jsonb->>'sub')::uuid;
  b uuid := (current_setting('fixture.b')::jsonb->>'sub')::uuid;
begin
  if exists (select 1 from auth.users where id = a)
    or exists (select 1 from public.sleep_accounts where user_id = a)
    or not exists (select 1 from auth.users where id = b)
    or not exists (select 1 from public.sleep_accounts
      where user_id = b and revision = current_setting('fixture.b_revision')::int)
  then raise exception 'account deletion cascade or isolation failed'; end if;
end;
$cascade$;

rollback;
