-- Read-only post-deployment checks. Does not return any member data.
-- Run as the project postgres role, not as a client or service key.
with routines as (
  select proc.oid, proc.proowner, proc.prosecdef, expected.needs_definer
  from (values
    ('public.read_sleep_account()', false),
    ('public.save_sleep_account(integer,jsonb,jsonb,text)', true),
    ('public.erase_sleep_account(integer)', true),
    ('public.delete_pogeun_account()', true),
    ('pogeun_private.member_id()', true)
  ) as expected(signature, needs_definer)
  left join pg_proc as proc on proc.oid = to_regprocedure(expected.signature)
)
select
  (select relrowsecurity from pg_class where oid = 'public.sleep_accounts'::regclass)
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'sleep_accounts'
        and policyname = 'read_own_sleep_account' and cmd = 'SELECT'
        and 'authenticated' = any(roles)
    ) as rls_enabled,
  not has_table_privilege('anon', 'public.sleep_accounts', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
    and has_table_privilege('authenticated', 'public.sleep_accounts', 'SELECT')
    and not has_table_privilege('authenticated', 'public.sleep_accounts', 'INSERT,UPDATE,DELETE,TRUNCATE')
    as table_permissions_ok,
  count(oid) = 5 and bool_and(
    prosecdef = needs_definer
    and not has_function_privilege('anon', oid, 'EXECUTE')
    and has_function_privilege('authenticated', oid, 'EXECUTE')
  ) as functions_ok,
  bool_and(case when needs_definer then
    has_table_privilege(proowner, 'auth.users', 'SELECT')
    and has_table_privilege(proowner, 'auth.sessions', 'SELECT')
    and exists (select 1 from pg_roles where pg_roles.oid = proowner and (rolsuper or rolbypassrls))
    else true end)
    and has_table_privilege((select proowner from pg_proc where oid = to_regprocedure('public.delete_pogeun_account()')),
      'auth.users', 'DELETE') as auth_access_ok
from routines;
