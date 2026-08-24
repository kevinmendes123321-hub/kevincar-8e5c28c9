ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS periodo text NOT NULL DEFAULT 'mensal';

ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_periodo_check;

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_periodo_check
  CHECK (periodo IN ('mensal','trimestral','semestral','anual'));