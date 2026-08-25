drop policy if exists "planos sao publicos para leitura" on public.plan_features;
create policy "planos visiveis para logados"
on public.plan_features for select to authenticated using (true);

revoke select on public.plan_features from anon;

drop policy if exists "permissoes visiveis para logados" on public.role_permissions;
create policy "permissoes do proprio papel"
on public.role_permissions for select to authenticated
using (
  public.is_super_admin(auth.uid())
  or role = public.current_org_role(auth.uid())
);