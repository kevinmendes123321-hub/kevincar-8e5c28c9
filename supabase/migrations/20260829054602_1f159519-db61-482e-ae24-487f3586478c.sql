CREATE OR REPLACE FUNCTION public.can_access_org(_org uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.is_super_admin()
      OR (_org IS NOT NULL AND _org = public.current_org_id());
$function$;

CREATE OR REPLACE FUNCTION public.set_org_id()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _org_atual uuid;
  _jwt_role text;
  _privilegiado boolean;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    _org_atual := public.current_org_id();

    -- Super admin pode gravar em qualquer empresa desde que informe a empresa.
    IF public.is_super_admin() THEN
      IF NEW.organization_id IS NULL THEN
        IF _org_atual IS NULL THEN
          RAISE EXCEPTION 'Informe a empresa de destino para esta gravacao';
        END IF;
        NEW.organization_id := _org_atual;
      END IF;
      RETURN NEW;
    END IF;

    IF NEW.organization_id IS NULL THEN
      IF _org_atual IS NULL THEN
        RAISE EXCEPTION 'Usuario sem empresa ativa: gravacao recusada';
      END IF;
      NEW.organization_id := _org_atual;
    ELSIF _org_atual IS NULL OR NEW.organization_id <> _org_atual THEN
      RAISE EXCEPTION 'Gravacao em empresa diferente da empresa ativa nao e permitida';
    END IF;
    RETURN NEW;
  END IF;

  _jwt_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif((nullif(current_setting('request.jwt.claims', true), '')::json ->> 'role'), '')
  );
  _privilegiado := (_jwt_role = 'service_role')
    OR (current_user IN ('postgres', 'supabase_admin', 'service_role'));

  IF NOT _privilegiado THEN
    RAISE EXCEPTION 'Gravacao sem sessao autenticada nao e permitida';
  END IF;

  IF NEW.organization_id IS NULL THEN
    RAISE EXCEPTION 'organization_id obrigatorio para gravacoes de servico';
  END IF;

  RETURN NEW;
END;
$function$;