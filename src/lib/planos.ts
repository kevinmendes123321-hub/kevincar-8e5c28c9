export type Plano = "basico" | "profissional" | "premium";

export const ORDEM_PLANOS: Plano[] = ["basico", "profissional", "premium"];

export const PLANO_LABEL: Record<Plano, string> = {
  basico: "Básico",
  profissional: "Profissional",
  premium: "Gestor Pro",
};

export type Recurso =
  | "equipe"
  | "portal_cliente"
  | "anexos_os"
  | "estoque"
  | "financeiro_avancado"
  | "leitura_placa"
  | "agenda"
  | "relatorios_avancados"
  | "ia_tecnica";

type Info = { nome: string; plano: Plano; beneficio: string };

/** Recursos bloqueáveis: nome, plano mínimo que libera e benefício (usado no upsell). */
export const RECURSOS: Record<Recurso, Info> = {
  equipe: {
    nome: "Equipe",
    plano: "profissional",
    beneficio: "Cadastre sua equipe e defina o responsável por cada ordem de serviço.",
  },
  portal_cliente: {
    nome: "Portal do cliente",
    plano: "profissional",
    beneficio: "Envie um link para o cliente acompanhar e aprovar o orçamento pelo celular.",
  },
  anexos_os: {
    nome: "Fotos na OS",
    plano: "profissional",
    beneficio: "Registre fotos da entrada, do diagnóstico e do serviço concluído.",
  },
  estoque: {
    nome: "Estoque",
    plano: "profissional",
    beneficio: "Controle peças, saldo mínimo e baixa automática pelas ordens de serviço.",
  },
  financeiro_avancado: {
    nome: "Financeiro avançado",
    plano: "profissional",
    beneficio:
      "Despesas, resultado estimado, ticket médio, clientes devendo, metas e comparativos.",
  },
  leitura_placa: {
    nome: "Leitura de placa por foto",
    plano: "basico",
    beneficio: "A IA lê a placa e preenche os dados do veículo automaticamente.",
  },
  agenda: {
    nome: "Agenda",
    plano: "profissional",
    beneficio: "Agendamento de serviços e distribuição pela equipe.",
  },
  relatorios_avancados: {
    nome: "Relatórios avançados",
    plano: "premium",
    beneficio: "Relatórios detalhados, exportações e análises de produtividade.",
  },
  ia_tecnica: {
    nome: "IA técnica",
    plano: "premium",
    beneficio: "Diagnóstico assistido, códigos de falha e análise inteligente do negócio.",
  },
};

export function planoDoRecurso(feature: string): Plano {
  return RECURSOS[feature as Recurso]?.plano ?? "profissional";
}

export function infoRecurso(feature: string): Info {
  return (
    RECURSOS[feature as Recurso] ?? {
      nome: "Recurso",
      plano: "profissional" as Plano,
      beneficio: "Disponível em um plano superior.",
    }
  );
}

export const MSG_RECURSO_BLOQUEADO = (feature: string) => {
  const info = infoRecurso(feature);
  return `${info.nome} está disponível no plano ${PLANO_LABEL[info.plano]}.`;
};

/** Limite de usuários COM LOGIN por plano (o proprietário conta; sem login não conta). */
export const LIMITE_USUARIOS: Record<Plano, number> = {
  basico: 2,
  profissional: 5,
  premium: 10,
};

export const limiteUsuarios = (plano?: Plano | null) =>
  plano ? LIMITE_USUARIOS[plano] : 1;
