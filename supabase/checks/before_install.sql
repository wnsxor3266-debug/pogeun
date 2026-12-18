-- Read-only checks only. These checks do not read any user or record rows.
-- For the initial installation, review the selected project, existing schema
-- and backup policy separately. This query does not check project ownership.
select
  current_user as install_role,
  not row_security_active('auth.users') and not row_security_active('auth.sessions')
    and has_table_privilege(current_user, 'auth.users', 'SELECT')
    and has_table_privilege(current_user, 'auth.users', 'DELETE')
    and has_table_privilege(current_user, 'auth.sessions', 'SELECT') as auth_access,
  has_database_privilege(current_database(), 'CREATE')
    and has_schema_privilege('public', 'CREATE') as can_install,
  to_regnamespace('pogeun_private') is null
    and to_regclass('public.sleep_accounts') is null
    and not exists (
      select 1 from pg_proc p
      where p.pronamespace = 'public'::regnamespace
      and p.proname in ('read_sleep_account', 'save_sleep_account',
        'erase_sleep_account', 'delete_pogeun_account')
    ) as names_available,
  not exists (
    select 1
    from (values
      ('users','id'), ('users','email_confirmed_at'), ('users','last_sign_in_at'),
      ('users','deleted_at'), ('users','is_anonymous'), ('sessions','id'),
      ('sessions','user_id'), ('sessions','not_after'), ('sessions','created_at')
    ) as expected(rel, col)
    where not exists (
      select 1 from information_schema.columns c
      where c.table_schema = 'auth' and c.table_name = expected.rel and c.column_name = expected.col
    )
  ) and to_regprocedure('auth.uid()') is not null and to_regprocedure('auth.jwt()') is not null as auth_schema_ok;
