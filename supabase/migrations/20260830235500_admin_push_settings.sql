create table if not exists public.admin_push_settings (
  id boolean primary key default true check (id = true),
  vapid_public text not null,
  vapid_private text not null,
  subject text not null,
  updated_at timestamptz not null default now()
);

alter table public.admin_push_settings enable row level security;
revoke all on table public.admin_push_settings from anon, authenticated;
grant select, insert, update, delete on table public.admin_push_settings to service_role;
