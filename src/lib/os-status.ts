export type OsStatus =
  | "orcamento"
  | "aguardando_aprovacao"
  | "aprovado"
  | "recusado"
  | "em_servico"
  | "aguardando_peca"
  | "finalizado"
  | "entregue"
  | "cancelado"
  | "concluido";

export const STATUS_PADRAO: OsStatus = "em_servico";

/** Status usado apenas pelas OS antigas, anteriores ao controle de status. */
export const STATUS_HISTORICO: OsStatus = "concluido";

type Def = { value: OsStatus; label: string; classe: string; historico?: boolean };

export const OS_STATUS: Def[] = [
  { value: "orcamento", label: "Orçamento", classe: "bg-muted text-muted-foreground" },
  {
    value: "aguardando_aprovacao",
    label: "Aguardando aprovação",
    classe: "bg-warning/25 text-warning-foreground",
  },
  { value: "aprovado", label: "Aprovado", classe: "bg-success/15 text-success" },
  { value: "recusado", label: "Recusado", classe: "bg-destructive/10 text-destructive" },
  { value: "em_servico", label: "Em serviço", classe: "bg-primary/10 text-primary" },
  {
    value: "aguardando_peca",
    label: "Aguardando peça",
    classe: "bg-warning/25 text-warning-foreground",
  },
  { value: "finalizado", label: "Finalizado", classe: "bg-success/15 text-success" },
  { value: "entregue", label: "Entregue", classe: "bg-muted text-muted-foreground" },
  { value: "cancelado", label: "Cancelado", classe: "bg-destructive/10 text-destructive" },
  {
    value: "concluido",
    label: "Concluído (histórico)",
    classe: "bg-muted text-muted-foreground",
    historico: true,
  },
];

/** Status oferecidos ao usuário ao criar/editar uma OS (sem o histórico). */
export const OS_STATUS_SELECIONAVEIS = OS_STATUS.filter((s) => !s.historico);

/** Status que representam o fluxo de orçamento. */
export const STATUS_ORCAMENTO: OsStatus[] = ["orcamento", "aguardando_aprovacao", "recusado"];

/** Status que representam serviço ainda em aberto (não finalizado/entregue/cancelado). */
export const STATUS_ABERTOS: OsStatus[] = [
  "orcamento",
  "aguardando_aprovacao",
  "aprovado",
  "em_servico",
  "aguardando_peca",
];

export function statusDef(value: string | null | undefined): Def {
  return (
    OS_STATUS.find((s) => s.value === value) ?? {
      value: STATUS_HISTORICO,
      label: value ? String(value) : "Concluído (histórico)",
      classe: "bg-muted text-muted-foreground",
    }
  );
}

export const statusLabel = (value: string | null | undefined) => statusDef(value).label;
