import type { ReactNode } from "react";

/**
 * Dados pessoais e de cobrança não bloqueiam mais a entrada no sistema.
 * O cadastro público pede somente as informações mínimas para começar e o
 * restante é completado no fluxo de cobrança quando o cliente decidir assinar.
 */
export function CompleteCadastroGate({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
