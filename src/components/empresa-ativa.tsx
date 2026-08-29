import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";

import { useAcesso } from "@/hooks/use-acesso";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

/**
 * Mostra a empresa ativa e o e-mail da sessão atual.
 * Serve para identificar de imediato quando a conta aberta não é a esperada.
 */
export function EmpresaAtiva({ className }: { className?: string }) {
  const { contexto } = useAcesso();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (ativo) setEmail(data.session?.user.email ?? null);
    });
    return () => {
      ativo = false;
    };
  }, []);

  const nome = (contexto as any)?.organizacao_nome as string | undefined;
  if (!nome && !email) return null;

  return (
    <span
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground",
        className,
      )}
      title={email ? `Sessão: ${email}` : undefined}
    >
      <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">
        <span className="font-medium text-foreground">{nome ?? "Sem empresa ativa"}</span>
        {email ? <span className="hidden sm:inline"> · {email}</span> : null}
      </span>
    </span>
  );
}
