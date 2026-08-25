CREATE OR REPLACE FUNCTION public.sincronizar_vencimento_assinatura(_org uuid DEFAULT current_org_id())
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE s record;
BEGIN
  IF _org IS NULL THEN RETURN; END IF;

  SELECT * INTO s FROM public.subscriptions
   WHERE organization_id = _org FOR UPDATE;
  IF s IS NULL THEN RETURN; END IF;

  IF s.status = 'teste'
     AND s.teste_fim IS NOT NULL
     AND s.teste_fim < current_date THEN
    UPDATE public.subscriptions SET status = 'vencida' WHERE id = s.id;

    INSERT INTO public.subscription_history (
      organization_id, acao, plano_anterior, plano_novo,
      status_anterior, status_novo, detalhes
    ) VALUES (
      _org, 'teste_encerrado', s.plano, s.plano,
      'teste'::subscription_status, 'vencida'::subscription_status,
      'Período de teste grátis encerrado em ' || s.teste_fim::text || '.'
    );
    RETURN;
  END IF;

  IF s.status = 'ativa'
     AND s.status_pagamento = 'vencido'
     AND s.data_vencimento IS NOT NULL
     AND s.data_vencimento + 3 < current_date THEN
    UPDATE public.subscriptions
       SET status = 'vencida'
     WHERE id = s.id;

    INSERT INTO public.subscription_history (
      organization_id, acao, plano_anterior, plano_novo,
      status_anterior, status_novo, detalhes
    ) VALUES (
      _org, 'vencimento_automatico', s.plano, s.plano,
      'ativa'::subscription_status, 'vencida'::subscription_status,
      'Pagamento vencido há mais de 3 dias (carência encerrada).'
    );
  END IF;
END $function$;

-- Corrige as assinaturas em teste já expiradas
INSERT INTO public.subscription_history (
  organization_id, acao, plano_anterior, plano_novo,
  status_anterior, status_novo, detalhes
)
SELECT s.organization_id, 'teste_encerrado', s.plano, s.plano,
       'teste'::subscription_status, 'vencida'::subscription_status,
       'Período de teste grátis encerrado em ' || s.teste_fim::text || '.'
FROM public.subscriptions s
WHERE s.status = 'teste' AND s.teste_fim IS NOT NULL AND s.teste_fim < current_date;

UPDATE public.subscriptions
SET status = 'vencida'
WHERE status = 'teste' AND teste_fim IS NOT NULL AND teste_fim < current_date;