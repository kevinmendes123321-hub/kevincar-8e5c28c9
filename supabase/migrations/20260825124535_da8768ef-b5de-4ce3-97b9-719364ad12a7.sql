ALTER TABLE public.produtos ADD COLUMN IF NOT EXISTS codigo_barras text;

CREATE UNIQUE INDEX IF NOT EXISTS produtos_org_codigo_barras_idx
  ON public.produtos (organization_id, codigo_barras)
  WHERE codigo_barras IS NOT NULL AND codigo_barras <> '';