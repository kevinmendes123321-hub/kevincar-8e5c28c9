import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/hooks/use-acesso";
import type { TipoNegocio } from "@/lib/servicos-catalogo";
import { useOrgAtiva } from "@/hooks/use-org-ativa";


export type Produto = {
  id: string;
  nome: string;
  sku: string | null;
  codigo_barras: string | null;
  categoria: string | null;
  quantidade: number;
  estoque_minimo: number;
  preco_custo: number;
  preco_venda: number;
  observacao: string | null;
  ativo: boolean;
  created_at: string;
};

/** Remove apenas os espaços das pontas. Nunca altera os dígitos nem aplica máscara. */
export function normalizarCodigo(valor?: string | null) {
  return String(valor ?? "").trim();
}

export type ProdutoPorCodigo = {
  id: string;
  nome: string;
  quantidade: number;
  ativo: boolean;
  codigo_barras: string | null;
};

/**
 * Localiza o produto pelo código de barras dentro da própria oficina
 * (o isolamento é garantido pela visão/RLS do banco).
 */
export async function buscarProdutoPorCodigo(codigo: string): Promise<ProdutoPorCodigo | null> {
  const alvo = normalizarCodigo(codigo);
  if (!alvo) return null;
  const { data, error } = await (supabase as any)
    .from("produtos_operacional")
    .select("id, nome, quantidade, ativo, codigo_barras")
    .eq("codigo_barras", alvo)
    .maybeSingle();
  if (error) throw error;
  return (data as ProdutoPorCodigo | null) ?? null;
}


export type TipoMovimentacao = "entrada" | "saida_os" | "ajuste" | "estorno";

export type Movimentacao = {
  id: string;
  produto_id: string;
  lancamento_id: string | null;
  tipo: TipoMovimentacao;
  quantidade: number;
  motivo: string | null;
  saldo_apos: number;
  created_at: string;
};

export const ROTULO_MOVIMENTACAO: Record<TipoMovimentacao, string> = {
  entrada: "Entrada",
  saida_os: "Saída (OS)",
  ajuste: "Ajuste",
  estorno: "Estorno",
};

/** Status de OS que efetivamente consomem estoque (espelha reconciliar_estoque_os no banco). */
export const STATUS_CONSOME_ESTOQUE = [
  "aprovado",
  "em_servico",
  "aguardando_peca",
  "finalizado",
  "entregue",
  "concluido",
] as const;

export function consomeEstoque(status?: string | null) {
  return STATUS_CONSOME_ESTOQUE.includes((status ?? "") as (typeof STATUS_CONSOME_ESTOQUE)[number]);
}

export const CATEGORIAS_PRODUTO: Record<TipoNegocio, string[]> = {
  mecanica: ["Filtros", "Óleos e fluidos", "Freios", "Suspensão", "Motor", "Correias", "Outros"],
  autoeletrica: ["Baterias", "Lâmpadas", "Fusíveis e relés", "Sensores", "Chicotes", "Outros"],
  funilaria: ["Tintas", "Lixas e abrasivos", "Massas", "Peças de lataria", "Outros"],
  borracharia: ["Pneus", "Câmaras", "Válvulas", "Contrapesos", "Outros"],
  lavajato: ["Shampoos", "Ceras", "Panos e aplicadores", "Higienização", "Outros"],
  moto: ["Pneus", "Óleos", "Freios", "Transmissão", "Elétrica", "Outros"],
  outro: ["Peças", "Materiais", "Consumíveis", "Outros"],
};

export function categoriasPara(tipo?: string | null) {
  return CATEGORIAS_PRODUTO[(tipo ?? "outro") as TipoNegocio] ?? CATEGORIAS_PRODUTO.outro;
}

export function estoqueBaixo(p: Pick<Produto, "quantidade" | "estoque_minimo">) {
  return Number(p.quantidade) <= Number(p.estoque_minimo);
}

/**
 * Produtos do estoque. Quem não tem "financeiro.ver" lê a visão operacional,
 * que não expõe preço de custo nem de venda (restrição garantida no banco).
 */
export function useProdutos(apenasAtivos = false) {
  const { pode, isLoading: carregandoAcesso, contexto } = useAcesso();
  const podeFinanceiro = pode("financeiro.ver");
  const { orgId, escopo, pronto } = useOrgAtiva();
  return useQuery({
    queryKey: ["produtos", apenasAtivos, podeFinanceiro, escopo],
    enabled: !carregandoAcesso && pronto,
    queryFn: async () => {
      const campos = podeFinanceiro
        ? "id, nome, sku, codigo_barras, categoria, quantidade, estoque_minimo, preco_custo, preco_venda, observacao, ativo, created_at"
        : "id, nome, sku, codigo_barras, categoria, quantidade, estoque_minimo, observacao, ativo, created_at";
      let q = (supabase as any)
        .from(podeFinanceiro ? "produtos" : "produtos_operacional")
        .select(campos)
        .filter("organization_id", orgId ? "eq" : "not.is", orgId)
        .order("nome");
      if (apenasAtivos) q = q.eq("ativo", true);

      const { data, error } = await q;
      if (error) throw error;
      return ((data ?? []) as any[]).map((p) => ({
        preco_custo: 0,
        preco_venda: 0,
        ...p,
      })) as Produto[];
    },
  });
}


export function useMovimentacoes(produtoId: string | null) {
  return useQuery({
    queryKey: ["estoque-movimentacoes", produtoId],
    enabled: Boolean(produtoId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("estoque_movimentacoes")
        .select("id, produto_id, lancamento_id, tipo, quantidade, motivo, saldo_apos, created_at")
        .eq("produto_id", produtoId as string)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as Movimentacao[];
    },
  });
}

export const qtdFmt = (n: number) =>
  Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
