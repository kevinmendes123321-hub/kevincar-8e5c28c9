import type { QueryClient } from "@tanstack/react-query";

/** Chaves de cache afetadas por qualquer alteração em lançamentos. */
export const CHAVES_LANCAMENTOS = [
  ["lancamentos"],
  ["lancamento-itens-todos"],
  ["dashboard"],
  ["metricas"],
  ["metrics"],
  ["relatorios"],
  ["despesas"],
] as const;

/** Invalida (e refaz) todas as queries que alimentam Dashboard e relatórios. */
export function invalidarLancamentos(queryClient: QueryClient) {
  return Promise.all(
    CHAVES_LANCAMENTOS.map((key) =>
      queryClient.invalidateQueries({ queryKey: [...key], refetchType: "all" }),
    ),
  );
}

/** Data civil local (yyyy-MM-dd), sem qualquer conversão para UTC. */
export function getHojeLocal(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

/** Alias mantido para os filtros já existentes do Dashboard. */
export const dataHojeSP = getHojeLocal;
