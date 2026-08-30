/**
 * Conteúdo da página pública de vendas do Gestor Pro.
 *
 * Regra: só entra aqui recurso REALMENTE implementado.
 * Não anunciar Agenda, IA técnica, Emergência ou qualquer item futuro.
 */

import { brl } from "@/lib/utils";
import type { Plano } from "@/lib/planos";

/** Dias do teste grátis (espelha DIAS_TESTE do cadastro, que é server-only). */
export const TESTE_DIAS = 3;


export const CTA_PRIMARIO = `Testar grátis por ${TESTE_DIAS} dias`;
export const CTA_SECUNDARIO = "Ver planos";

export const brlMes = (v: number) =>
  `${brl(v)}/mês`;

export type Beneficio = { titulo: string; texto: string; icone: string };

export const BENEFICIOS: Beneficio[] = [
  {
    icone: "LayoutGrid",
    titulo: "Tudo organizado em um só lugar",
    texto:
      "Clientes, itens atendidos, serviços e histórico deixam de viver em caderno, bloco de notas ou grupo de WhatsApp.",
  },
  {
    icone: "DollarSign",
    titulo: "Saiba quanto entrou e quanto falta receber",
    texto:
      "Acompanhe faturamento, despesas, ticket médio e quem ainda está devendo, com filtros por período.",
  },
  {
    icone: "Wrench",
    titulo: "Acompanhe cada serviço",
    texto:
      "Do orçamento à entrega, cada ordem tem status, itens, valores e responsável — sem depender da memória.",
  },
  {
    icone: "Package",
    titulo: "Controle peças e produtos",
    texto:
      "Saldo, custo e estoque mínimo atualizados automaticamente pela ordem de serviço, com histórico de movimentação.",
  },
  {
    icone: "Sparkles",
    titulo: "Profissionalize o atendimento",
    texto:
      "Orçamento aprovado pelo cliente por link, documento pronto para imprimir e mensagens de WhatsApp já preenchidas.",
  },
  {
    icone: "Users",
    titulo: "Gerencie sua equipe",
    texto:
      "Cadastre quem trabalha com você, defina o responsável por cada serviço e libere acesso ao sistema quando quiser.",
  },
];

export type Recurso = { nome: string; texto: string; icone: string };

/** Somente recursos existentes hoje no produto. */
export const RECURSOS_VITRINE: Recurso[] = [
  {
    icone: "LayoutGrid",
    nome: "Painel de indicadores",
    texto: "Faturamento, serviços em andamento e atendimentos do período em uma tela.",
  },
  {
    icone: "Users",
    nome: "Clientes",
    texto: "Cadastro com CPF/CNPJ, contato e histórico completo de atendimentos.",
  },
  {
    icone: "Car",
    nome: "Veículos e itens",
    texto: "Cada cliente com seus veículos, equipamentos ou itens atendidos.",
  },
  {
    icone: "ClipboardList",
    nome: "Ordens de serviço",
    texto: "Numeração automática, status operacional, serviços e peças com valor e custo.",
  },
  {
    icone: "CheckCircle2",
    nome: "Orçamento e aprovação",
    texto: "Envie o orçamento e registre a aprovação ou recusa do cliente.",
  },
  {
    icone: "Printer",
    nome: "Impressão e recibo",
    texto: "Documento da ordem pronto para imprimir ou salvar em PDF pelo navegador.",
  },
  {
    icone: "MessageCircle",
    nome: "WhatsApp",
    texto: "Mensagens prontas de orçamento, serviço pronto e acompanhamento.",
  },
  {
    icone: "ListChecks",
    nome: "Catálogo de serviços",
    texto: "Serviços e preços salvos para lançar em segundos na ordem.",
  },
  {
    icone: "DollarSign",
    nome: "Financeiro",
    texto: "Recebido, a receber, despesas, ticket médio, resultado estimado e metas do mês.",
  },
  {
    icone: "BarChart3",
    nome: "Relatórios",
    texto: "Comparativos por período para enxergar a evolução do negócio.",
  },
  {
    icone: "UserCog",
    nome: "Equipe",
    texto: "Funcionários, responsável pela ordem e acesso ao sistema por convite.",
  },
  {
    icone: "Package",
    nome: "Estoque",
    texto: "Produtos, estoque mínimo, baixa automática pela ordem e histórico de movimentações.",
  },
  {
    icone: "Camera",
    nome: "Fotos na ordem",
    texto: "Registre entrada, diagnóstico e conclusão com fotos anexadas ao serviço.",
  },
  {
    icone: "Link2",
    nome: "Portal do cliente",
    texto: "Link seguro para o cliente acompanhar e aprovar o serviço pelo celular.",
  },
  {
    icone: "ScanLine",
    nome: "Leitura de placa por foto",
    texto: "Aponte a câmera para a placa e os dados do veículo são preenchidos.",
  },
  {
    icone: "Smartphone",
    nome: "Funciona no celular",
    texto: "App instalável no telefone, com modo claro e escuro.",
  },
];

export type Passo = { numero: number; titulo: string; texto: string };

export const PASSOS: Passo[] = [
  {
    numero: 1,
    titulo: "Crie sua conta",
    texto: `Cadastro em poucos minutos, sem cartão de crédito. O teste de ${TESTE_DIAS} dias já começa liberado.`,
  },
  {
    numero: 2,
    titulo: "Configure seu negócio",
    texto: "Informe o segmento, cadastre seus serviços e, se quiser, sua equipe e produtos.",
  },
  {
    numero: 3,
    titulo: "Comece a gerenciar",
    texto: "Lance a primeira ordem de serviço e acompanhe o financeiro desde o primeiro dia.",
  },
];

export const SEGMENTOS_VITRINE = [
  { nome: "Mecânica", icone: "Wrench" },
  { nome: "Autoelétrica", icone: "Zap" },
  { nome: "Motos", icone: "Bike" },
  { nome: "Bicicletas", icone: "Bike" },
  { nome: "Assistência e técnicos", icone: "Cpu" },
  { nome: "Outros serviços", icone: "Briefcase" },
];

export type PlanoVenda = {
  id: Plano;
  nome: string;
  preco: number;
  resumo: string;
  usuarios: number;
  destaque?: boolean;
  selo?: string;
  itens: string[];
};

const PLANO_COMPLETO_ITENS = [
  "Clientes, veículos e itens",
  "Ordens de serviço ilimitadas",
  "Orçamentos, aprovação e impressão",
  "Mensagens de WhatsApp",
  "Catálogo de serviços",
  "Financeiro completo, despesas e metas",
  "Agenda e equipe",
  "Responsável pela ordem",
  "Portal do cliente por link",
  "Fotos na ordem de serviço",
  "Estoque com baixa automática",
  "Relatórios avançados",
  "Leitura de placa por foto",
];

export const PLANOS_VENDA: PlanoVenda[] = [
  {
    // O identificador premium é mantido internamente para compatibilidade com
    // o enum do banco, assinaturas antigas, webhooks e gates de recursos.
    id: "premium",
    nome: "Gestor Pro",
    preco: 39.9,
    resumo: "Todos os recursos por um preço simples e sem complicação.",
    usuarios: 1,
    destaque: true,
    selo: "PLANO COMPLETO",
    itens: PLANO_COMPLETO_ITENS,
  },
];

export type Pergunta = { pergunta: string; resposta: string };

export const FAQ: Pergunta[] = [
  {
    pergunta: "O que é o Gestor Pro?",
    resposta:
      "É um sistema de gestão para negócios de serviços. Ele reúne clientes, itens atendidos, ordens de serviço, financeiro, equipe e estoque em um só lugar, no computador ou no celular.",
  },
  {
    pergunta: "Preciso instalar alguma coisa?",
    resposta:
      "Não. O Gestor Pro funciona direto no navegador. Se quiser, você pode instalá-lo como aplicativo no celular ou no computador com um toque.",
  },
  {
    pergunta: "Funciona no celular?",
    resposta:
      "Sim. Todas as telas são feitas para uso no celular, inclusive lançar ordens de serviço e consultar o financeiro fora da oficina.",
  },
  {
    pergunta: "Meus dados ficam separados dos outros clientes?",
    resposta:
      "Sim. Cada empresa tem seu próprio espaço e as regras de acesso do banco garantem que ninguém veja os dados de outra empresa.",
  },
  {
    pergunta: "Quantos usuários posso ter?",
    resposta: "O plano inclui 1 usuário com login. Funcionários cadastrados sem acesso ao sistema não ocupam essa vaga. Logins adicionais poderão ser contratados futuramente.",
  },
  {
    pergunta: "Como funciona o teste grátis?",
    resposta: `Você cria sua conta e usa todos os recursos do Gestor Pro por ${TESTE_DIAS} dias. Não pedimos cartão de crédito e não há cobrança automática ao final.`,
  },
  {
    pergunta: "Serve somente para oficina?",
    resposta:
      "Não. Ele atende qualquer negócio que trabalhe com serviços: mecânica, autoelétrica, motos, bicicletas, assistência técnica e outros. Os nomes das telas se adaptam ao segmento escolhido no cadastro.",
  },
  {
    pergunta: "Posso cancelar?",
    resposta:
      "Sim, sem multa nem fidelidade. É só avisar o suporte; seus dados permanecem guardados.",
  },
];
