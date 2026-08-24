DROP POLICY "agendamentos atualizacao" ON public.agendamentos;
CREATE POLICY "agendamentos atualizacao" ON public.agendamentos
  FOR UPDATE TO authenticated
  USING (can_access_org(organization_id) AND org_tem_recurso('agenda', organization_id) AND org_ativa(organization_id))
  WITH CHECK (can_access_org(organization_id) AND org_tem_recurso('agenda', organization_id) AND org_ativa(organization_id));

DROP POLICY "agenda_bloqueios atualizacao" ON public.agenda_bloqueios;
CREATE POLICY "agenda_bloqueios atualizacao" ON public.agenda_bloqueios
  FOR UPDATE TO authenticated
  USING (can_access_org(organization_id) AND org_tem_recurso('agenda', organization_id))
  WITH CHECK (can_access_org(organization_id) AND org_tem_recurso('agenda', organization_id));

DROP POLICY "expediente atualizacao" ON public.expediente;
CREATE POLICY "expediente atualizacao" ON public.expediente
  FOR UPDATE TO authenticated
  USING (can_access_org(organization_id) AND org_tem_recurso('agenda', organization_id))
  WITH CHECK (can_access_org(organization_id) AND org_tem_recurso('agenda', organization_id));

CREATE OR REPLACE FUNCTION public.responder_agendamento_publico(_token uuid, _acao text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _ag record; _limite integer;
BEGIN
  IF _acao NOT IN ('confirmar','cancelar') THEN RAISE EXCEPTION 'Acao invalida'; END IF;

  SELECT * INTO _ag FROM public.agendamentos WHERE token_publico = _token FOR UPDATE;
  IF _ag IS NULL THEN RAISE EXCEPTION 'Link invalido.'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.plan_features f
    WHERE f.plano = public.plano_efetivo(_ag.organization_id)
      AND f.feature = 'agenda'
      AND f.habilitado
  ) THEN
    RAISE EXCEPTION 'A agenda desta empresa nao esta disponivel no momento. Fale com a empresa.';
  END IF;

  IF _acao = 'confirmar' THEN
    IF _ag.status <> 'agendado' THEN
      RAISE EXCEPTION 'Este horario nao esta aguardando confirmacao.';
    END IF;
    UPDATE public.agendamentos
       SET status = 'confirmado', confirmado_em = now()
     WHERE id = _ag.id;
    RETURN 'confirmado';
  END IF;

  IF _ag.status NOT IN ('agendado','confirmado') THEN
    RAISE EXCEPTION 'Este horario nao pode mais ser cancelado.';
  END IF;

  SELECT COALESCE(c.cancelamento_limite_horas, 0) INTO _limite
    FROM public.agenda_config c WHERE c.organization_id = _ag.organization_id;

  IF COALESCE(_limite, 0) > 0 AND _ag.inicio - make_interval(hours => _limite) < now() THEN
    RAISE EXCEPTION 'O cancelamento pelo link so e permitido ate % hora(s) antes. Fale com a empresa.', _limite;
  END IF;

  UPDATE public.agendamentos
     SET status = 'cancelado', cancelado_em = now(), cancelado_por = 'cliente'
   WHERE id = _ag.id;
  RETURN 'cancelado';
END $function$;