CREATE OR REPLACE VIEW public.produtos_operacional AS
  SELECT id,
     organization_id,
     nome,
     sku,
     categoria,
     quantidade,
     estoque_minimo,
     observacao,
     ativo,
     created_at,
     updated_at,
     codigo_barras
    FROM produtos p
   WHERE can_access_org(organization_id) AND org_tem_recurso('estoque'::text, organization_id);