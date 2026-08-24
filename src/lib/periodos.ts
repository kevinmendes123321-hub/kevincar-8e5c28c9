/**
 * Períodos de contratação da assinatura (fonte única — cliente e servidor).
 * Os valores cobrados continuam sendo resolvidos no servidor a partir do
 * preço mensal do plano; o frontend nunca envia valor.
 */
export type Periodo = "mensal" | "trimestral" | "semestral" | "anual";

export const PERIODOS: Periodo[] = ["mensal", "trimestral", "semestral", "anual"];

export const PERIODO_LABEL: Record<Periodo, string> = {
  mensal: "Mensal",
  trimestral: "Trimestral",
  semestral: "Semestral",
  anual: "Anual",
};

/** Quantidade de meses cobrados de uma só vez. */
export const PERIODO_MESES: Record<Periodo, number> = {
  mensal: 1,
  trimestral: 3,
  semestral: 6,
  anual: 12,
};

/** Desconto aplicado sobre o total do período (0 a 1). */
export const PERIODO_DESCONTO: Record<Periodo, number> = {
  mensal: 0,
  trimestral: 0.1,
  semestral: 0.15,
  anual: 0.25,
};

/** Ciclo equivalente no Asaas. */
export const PERIODO_CICLO_ASAAS: Record<Periodo, string> = {
  mensal: "MONTHLY",
  trimestral: "QUARTERLY",
  semestral: "SEMIANNUALLY",
  anual: "YEARLY",
};

export function periodoValido(valor: unknown): valor is Periodo {
  return typeof valor === "string" && (PERIODOS as string[]).includes(valor);
}

export function normalizarPeriodo(valor: unknown): Periodo {
  return periodoValido(valor) ? valor : "mensal";
}

const arredondar = (v: number) => Math.round(v * 100) / 100;

/** Valor total cobrado no período, a partir do preço mensal cheio. */
export function valorDoPeriodo(precoMensal: number, periodo: Periodo): number {
  const p = normalizarPeriodo(periodo);
  return arredondar(precoMensal * PERIODO_MESES[p] * (1 - PERIODO_DESCONTO[p]));
}

/** Quanto o período representa por mês (para o texto "Equivale a"). */
export function valorEquivalenteMensal(precoMensal: number, periodo: Periodo): number {
  const p = normalizarPeriodo(periodo);
  return arredondar(valorDoPeriodo(precoMensal, p) / PERIODO_MESES[p]);
}

/** Sufixo da cobrança: "/mês", "/ 3 meses"… */
export function sufixoPeriodo(periodo: Periodo): string {
  const p = normalizarPeriodo(periodo);
  return p === "mensal" ? "/mês" : `/ ${PERIODO_MESES[p]} meses`;
}
