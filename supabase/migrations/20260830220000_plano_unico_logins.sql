-- Plano único: preserva tiers legados e permite cobrar logins adicionais no futuro.
-- Linhas antigas ficam com usuarios_login_incluidos NULL e mantêm o limite histórico.
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS usuarios_login_incluidos integer,
  ADD COLUMN IF NOT EXISTS usuarios_login_adicionais integer NOT NULL DEFAULT 0;

ALTER TABLE public.subscriptions
  ALTER COLUMN usuarios_login_incluidos SET DEFAULT 1;

ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_usuarios_login_incluidos_check,
  ADD CONSTRAINT subscriptions_usuarios_login_incluidos_check
    CHECK (usuarios_login_incluidos IS NULL OR usuarios_login_incluidos >= 1),
  DROP CONSTRAINT IF EXISTS subscriptions_usuarios_login_adicionais_check,
  ADD CONSTRAINT subscriptions_usuarios_login_adicionais_check
    CHECK (usuarios_login_adicionais >= 0);

COMMENT ON COLUMN public.subscriptions.usuarios_login_incluidos IS
  'Logins incluídos na oferta contratada; NULL preserva o limite do plano legado.';
COMMENT ON COLUMN public.subscriptions.usuarios_login_adicionais IS
  'Quantidade de logins adicionais contratados; preço será definido futuramente.';

CREATE OR REPLACE FUNCTION public.limite_usuarios(_org uuid DEFAULT public.current_org_id())
 RETURNS integer
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (
      SELECT s.usuarios_login_incluidos + s.usuarios_login_adicionais
      FROM public.subscriptions s
      WHERE s.organization_id = _org
      LIMIT 1
    ),
    CASE public.plano_efetivo(_org)
      WHEN 'basico' THEN 2
      WHEN 'profissional' THEN 5
      WHEN 'premium' THEN 10
      ELSE 1
    END
  );
$function$;

REVOKE ALL ON FUNCTION public.limite_usuarios(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.limite_usuarios(uuid) TO authenticated, service_role;
