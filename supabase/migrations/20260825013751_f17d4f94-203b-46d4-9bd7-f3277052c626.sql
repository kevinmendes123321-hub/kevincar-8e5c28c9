-- 1) servicos_veiculo: exigir plano ativo
DROP POLICY IF EXISTS "acesso por oficina" ON public.servicos_veiculo;
CREATE POLICY "acesso por oficina"
  ON public.servicos_veiculo
  FOR ALL
  TO authenticated
  USING (can_access_org(organization_id) AND org_ativa(organization_id))
  WITH CHECK (can_access_org(organization_id) AND org_ativa(organization_id));

-- 2) push_subscriptions: exigir plano ativo
DROP POLICY IF EXISTS "acesso por oficina" ON public.push_subscriptions;
CREATE POLICY "acesso por oficina"
  ON public.push_subscriptions
  FOR ALL
  TO authenticated
  USING (can_access_org(organization_id) AND org_ativa(organization_id))
  WITH CHECK (can_access_org(organization_id) AND org_ativa(organization_id));

-- 3) Tabelas legadas do modulo de emergencia: somente admin geral
DROP POLICY IF EXISTS "acesso por oficina" ON public.chamados_emergencia;
CREATE POLICY "somente admin geral"
  ON public.chamados_emergencia
  FOR ALL
  TO authenticated
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

DROP POLICY IF EXISTS "acesso por oficina" ON public.emergencia_config;
CREATE POLICY "somente admin geral"
  ON public.emergencia_config
  FOR ALL
  TO authenticated
  USING (is_super_admin())
  WITH CHECK (is_super_admin());