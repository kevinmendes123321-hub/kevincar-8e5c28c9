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
  for (const key of CHAVES_LANCAMENTOS) {
    queryClient.invalidateQueries({ queryKey: [...key], refetchType: "all" });
  }
}

/** Data de hoje (yyyy-MM-dd) no fuso oficial do app. */
export function dataHojeSP(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
