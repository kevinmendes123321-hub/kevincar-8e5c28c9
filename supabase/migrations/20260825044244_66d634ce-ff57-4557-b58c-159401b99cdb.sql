-- 1) Preenche automaticamente o vencimento do teste (3 dias)
CREATE OR REPLACE FUNCTION public.set_trial_defaults()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.status = 'teste' THEN
    IF NEW.teste_fim IS NULL THEN
      NEW.teste_fim := (COALESCE(NEW.data_inicio, CURRENT_DATE) + 3);
    END IF;
    IF NEW.data_vencimento IS NULL THEN
      NEW.data_vencimento := NEW.teste_fim;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_trial_defaults ON public.subscriptions;
CREATE TRIGGER trg_set_trial_defaults
BEFORE INSERT OR UPDATE ON public.subscriptions
FOR EACH ROW EXECUTE FUNCTION public.set_trial_defaults();

-- 2) Backfill das contas em teste já existentes
UPDATE public.subscriptions
SET teste_fim = COALESCE(teste_fim, (created_at AT TIME ZONE 'America/Sao_Paulo')::date + 3)
WHERE status = 'teste' AND teste_fim IS NULL;

UPDATE public.subscriptions
SET data_vencimento = teste_fim
WHERE status = 'teste' AND data_vencimento IS DISTINCT FROM teste_fim;

-- 3) Teste sem data válida não libera mais acesso
CREATE OR REPLACE FUNCTION public.plano_efetivo(_org uuid)
RETURNS plan_tier
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  select case
    when s.status = 'teste' and s.teste_fim is not null and s.teste_fim >= current_date then 'premium'::plan_tier
    when s.status = 'ativa'
     and s.status_pagamento = 'vencido'
     and s.data_vencimento is not null
     and s.data_vencimento + 3 < current_date then null::plan_tier
    when s.status = 'ativa' then s.plano
    else null::plan_tier
  end
  from public.subscriptions s
  where s.organization_id = _org
  limit 1;
$function$;