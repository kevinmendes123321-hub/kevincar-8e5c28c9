import type { Plano } from "@/lib/planos";
import {
  PERIODO_LABEL,
  PERIODO_MESES,
  normalizarPeriodo,
  valorDoPeriodo,
  type Periodo,
} from "@/lib/periodos";

/**
 * Fonte única de verdade dos valores das mensalidades (servidor).
 * O frontend só informa o identificador do plano e o período; o valor cobrado
 * NUNCA vem do cliente.
 */
export const PRECO_MENSAL: Record<Plano, number> = {
  basico: 39.9,
  profissional: 69.9,
  premium: 39.9,
};

export const PLANOS_VALIDOS: Plano[] = ["basico", "profissional", "premium"];

/** Único plano disponível para novas contratações. Os demais são legados. */
export const PLANOS_COMERCIAIS: Plano[] = ["premium"];

export function planoValido(valor: unknown): valor is Plano {
  return typeof valor === "string" && (PLANOS_VALIDOS as string[]).includes(valor);
}

/** Preço mensal cheio (sem desconto de período). */
export function precoMensalDoPlano(plano: unknown): number {
  if (!planoValido(plano)) throw new Error("Plano inválido.");
  return PRECO_MENSAL[plano];
}

/**
 * Valor total cobrado de uma vez para o plano no período informado.
 * Sem período (ou "mensal") mantém exatamente o comportamento anterior.
 */
export function valorDoPlano(plano: unknown, periodo: unknown = "mensal"): number {
  return valorDoPeriodo(precoMensalDoPlano(plano), normalizarPeriodo(periodo));
}

const NOMES: Record<Plano, string> = {
  basico: "Básico",
  profissional: "Profissional",
  premium: "Gestor Pro",
};

export function nomeDoPlano(plano: Plano) {
  return NOMES[plano];
}

/** Descrição usada nas cobranças/assinaturas do provedor de pagamento. */
export function descricaoDoPlano(plano: Plano, periodo: Periodo = "mensal") {
  const p = normalizarPeriodo(periodo);
  const ciclo =
    p === "mensal" ? "mensal" : `${PERIODO_LABEL[p].toLowerCase()} — ${PERIODO_MESES[p]} meses`;
  return `Gestor Pro — Plano ${NOMES[plano]} (${ciclo})`;
}
