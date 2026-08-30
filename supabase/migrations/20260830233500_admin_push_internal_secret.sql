alter table public.admin_push_settings
  add column if not exists internal_secret text;

revoke all on table public.admin_push_settings from anon, authenticated;
grant select on table public.admin_push_settings to service_role;
