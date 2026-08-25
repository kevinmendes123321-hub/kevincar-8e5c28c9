CREATE TABLE public.utmify_envios (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  order_id text NOT NULL,
  status text NOT NULL,
  payment_method text,
  valor numeric,
  origem text NOT NULL DEFAULT 'checkout',
  http_status integer,
  resposta text,
  erro text,
  payload jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_utmify_envios_order ON public.utmify_envios (order_id);
CREATE INDEX idx_utmify_envios_created ON public.utmify_envios (created_at DESC);

GRANT SELECT ON public.utmify_envios TO authenticated;
GRANT ALL ON public.utmify_envios TO service_role;

ALTER TABLE public.utmify_envios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "utmify_envios_select_super_admin"
ON public.utmify_envios FOR SELECT TO authenticated
USING (public.is_super_admin());