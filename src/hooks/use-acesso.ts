import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getContextoAcesso } from "@/lib/assinaturas.functions";
import { planoDoRecurso, type Plano } from "@/lib/planos";

export const CHAVE_CONTEXTO_ACESSO = ["contexto-acesso"] as const;

export function useAcesso() {
  const carregar = useServerFn(getContextoAcesso);
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: CHAVE_CONTEXTO_ACESSO,
    queryFn: () => carregar(),
    // curto para que upgrade/downgrade apareça rapidamente
    staleTime: 10_000,
    refetchOnWindowFocus: true,
    // Falha de rede ou token em renovação não pode ser lida como "sem plano":
    // tentamos de novo antes de considerar erro.
    retry: 2,
    retryDelay: (tentativa) => Math.min(1000 * 2 ** tentativa, 4000),
    // Mantém o último contexto válido se um refetch falhar.
    placeholderData: (anterior: any) => anterior,
  });

  const ctx = query.data ?? null;
  const recursos = ctx?.recursos ?? [];
  const temRecurso = (feature: string) => recursos.includes(feature);

  return {
    ...query,
    contexto: ctx,
    /** true quando a consulta falhou (≠ "não tem assinatura") */
    falhou: query.isError,
    erro: query.error ?? null,
    carregando: query.isLoading,
    recarregar: () => query.refetch(),
    isSuperAdmin: ctx?.isSuperAdmin ?? false,
    status: ctx?.assinatura?.status ?? null,
    plano: ctx?.assinatura?.plano ?? null,
    planoEfetivo: (ctx?.plano_efetivo ?? null) as Plano | null,
    emTeste: ctx?.em_teste ?? false,
    diasTeste: ctx?.dias_teste ?? null,

    recursos,
    temRecurso,
    planoDoRecurso,
    /** true quando o recurso existe mas o plano atual não libera */
    recursoBloqueado: (feature: string) => !temRecurso(feature),
    papel: ctx?.papel ?? null,
    permissoes: ctx?.permissoes ?? [],
    podeSuperAdmin: ctx?.isSuperAdmin ?? false,
    pode: (permissao: string) =>
      (ctx?.isSuperAdmin ?? false) || (ctx?.permissoes ?? []).includes(permissao),
    /** plano libera o módulo E o usuário tem a permissão */
    podeUsar: (feature: string, permissao?: string) =>
      temRecurso(feature) &&
      (!permissao ||
        (ctx?.isSuperAdmin ?? false) ||
        (ctx?.permissoes ?? []).includes(permissao)),
    atualizarAcesso: () => qc.invalidateQueries({ queryKey: CHAVE_CONTEXTO_ACESSO }),
  };
}
