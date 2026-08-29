import { Building2 } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ESCOPO_TODAS, useOrgAtiva } from "@/hooks/use-org-ativa";
import { cn } from "@/lib/utils";

/**
 * Seletor visível apenas para o super admin: permite auditar uma empresa
 * específica ou todas as empresas de uma vez.
 */
export function SeletorEmpresa({ className }: { className?: string }) {
  const { isSuperAdmin, empresas, escopo, definirEscopo } = useOrgAtiva();
  if (!isSuperAdmin) return null;

  return (
    <div className={cn("flex min-w-0 items-center gap-2", className)}>
      <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <Select {...(escopo ? { value: escopo } : {})} onValueChange={definirEscopo}>
        <SelectTrigger className="h-9 w-full min-w-0 text-xs" aria-label="Empresa em visualização">
          <SelectValue placeholder="Selecionar empresa" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ESCOPO_TODAS}>Todas as empresas (visão geral)</SelectItem>
          {empresas.map((e) => (
            <SelectItem key={e.id} value={e.id}>
              {e.nome}
              {e.arquivada_em ? " (arquivada)" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
