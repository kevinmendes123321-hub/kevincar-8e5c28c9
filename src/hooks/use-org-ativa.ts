import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { useAcesso } from "@/hooks/use-acesso";
import { listarAssinantes } from "@/lib/assinaturas.functions";
import { gravarPreferencia, lerPreferencia } from "@/lib/marca";

/** Valor guardado quando o super admin quer auditar todas as empresas. */
export const ESCOPO_TODAS = "todas";
const CHAVE_PREF = "org-super-admin";

type Empresa = { id: string; nome: string; arquivada_em?: string | null };

/**
 * Empresa usada nas telas operacionais.
 * - Usuário comum: sempre a própria empresa.
 * - Super admin: pode alternar entre empresas ou ver todas (sem filtro).
 */
export function useOrgAtiva() {
  const { contexto, isSuperAdmin } = useAcesso();
  const qc = useQueryClient();
  const orgPropria = ((contexto as any)?.organization_id ?? null) as string | null;

  const [escolha, setEscolha] = useState<string | null>(null);
  useEffect(() => {
    setEscolha(lerPreferencia(CHAVE_PREF));
  }, []);

  const carregar = useServerFn(listarAssinantes);
  const { data: empresas = [] } = useQuery({
    enabled: isSuperAdmin,
    queryKey: ["empresas-super-admin"],
    staleTime: 60_000,
    retry: false,
    queryFn: async () => {
      try {
        const lista = (await carregar()) as any[];
        if (!Array.isArray(lista)) return [] as Empresa[];
        return lista.map((o) => ({
          id: o.id,
          nome: o.nome,
          arquivada_em: o.arquivada_em ?? null,
        })) as Empresa[];
      } catch {
        // Sem privilégio de administrador geral: mantém apenas a empresa própria.
        return [] as Empresa[];
      }
    },
  });


  const escopo = useMemo(() => {
    if (!isSuperAdmin) return orgPropria;
    if (!escolha) return orgPropria;
    if (escolha === ESCOPO_TODAS) return ESCOPO_TODAS;
    return escolha;
  }, [isSuperAdmin, escolha, orgPropria]);

  const definirEscopo = useCallback(
    (valor: string) => {
      gravarPreferencia(CHAVE_PREF, valor);
      setEscolha(valor);
      // Todas as listagens usam o escopo na queryKey; limpar garante dados novos.
      qc.invalidateQueries();
    },
    [qc],
  );

  const todas = escopo === ESCOPO_TODAS;

  return {
    isSuperAdmin,
    empresas,
    /** identificador da empresa ou "todas" — use na queryKey */
    escopo,
    /** id para filtrar consultas; null quando o super admin vê todas */
    orgId: todas ? null : (escopo as string | null),
    /** true quando não deve aplicar filtro por empresa */
    todas,
    /** consultas prontas para rodar (usuário comum precisa de empresa) */
    pronto: todas || !!escopo,
    definirEscopo,
    orgPropria,
  };
}

/** Aplica o filtro por empresa apenas quando há uma empresa selecionada. */
export function filtrarPorOrg<T extends { eq: (coluna: string, valor: any) => T }>(
  query: T,
  orgId: string | null,
): T {
  return orgId ? query.eq("organization_id", orgId) : query;
}
