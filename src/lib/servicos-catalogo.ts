import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/hooks/use-acesso";
import { useOrgAtiva } from "@/hooks/use-org-ativa";

export type ServicoCatalogo = {
  id: string;
  nome: string;
  categoria: string | null;
  descricao: string | null;
  valor_padrao: number;
  tempo_estimado_min: number | null;
  ativo: boolean;
};

export type TipoNegocio =
  | "mecanica"
  | "autoeletrica"
  | "funilaria"
  | "borracharia"
  | "lavajato"
  | "moto"
  | "outro";

export const TIPOS_NEGOCIO: { value: TipoNegocio; label: string }[] = [
  { value: "mecanica", label: "Mecânica geral" },
  { value: "autoeletrica", label: "Autoelétrica" },
  { value: "funilaria", label: "Funilaria e pintura" },
  { value: "borracharia", label: "Borracharia / alinhamento" },
  { value: "lavajato", label: "Lava-jato / estética" },
  { value: "moto", label: "Oficina de motos" },
  { value: "outro", label: "Outro segmento" },
];

export const SUGESTOES: Record<TipoNegocio, { nome: string; categoria: string }[]> = {
  mecanica: [
    { nome: "Troca de óleo e filtros", categoria: "Manutenção" },
    { nome: "Revisão geral", categoria: "Manutenção" },
    { nome: "Freios (pastilhas/discos)", categoria: "Freios" },
    { nome: "Suspensão", categoria: "Suspensão" },
    { nome: "Embreagem", categoria: "Transmissão" },
    { nome: "Correia dentada", categoria: "Motor" },
    { nome: "Arrefecimento", categoria: "Motor" },
  ],
  autoeletrica: [
    { nome: "Alternador", categoria: "Elétrica" },
    { nome: "Motor de Partida", categoria: "Elétrica" },
    { nome: "Scanner", categoria: "Diagnóstico" },
    { nome: "Bateria", categoria: "Elétrica" },
    { nome: "Injeção Eletrônica", categoria: "Diagnóstico" },
    { nome: "Chicote", categoria: "Elétrica" },
    { nome: "Ar Condicionado", categoria: "Climatização" },
  ],
  funilaria: [
    { nome: "Polimento", categoria: "Estética" },
    { nome: "Pintura de peça", categoria: "Pintura" },
    { nome: "Martelinho de ouro", categoria: "Funilaria" },
    { nome: "Troca de para-choque", categoria: "Funilaria" },
    { nome: "Reparo de porta", categoria: "Funilaria" },
  ],
  borracharia: [
    { nome: "Troca de pneu", categoria: "Pneus" },
    { nome: "Conserto de furo", categoria: "Pneus" },
    { nome: "Balanceamento", categoria: "Alinhamento" },
    { nome: "Alinhamento", categoria: "Alinhamento" },
    { nome: "Cambagem", categoria: "Alinhamento" },
  ],
  lavajato: [
    { nome: "Lavagem simples", categoria: "Lavagem" },
    { nome: "Lavagem completa", categoria: "Lavagem" },
    { nome: "Higienização interna", categoria: "Estética" },
    { nome: "Cristalização de vidros", categoria: "Estética" },
    { nome: "Enceramento", categoria: "Estética" },
  ],
  moto: [
    { nome: "Troca de óleo", categoria: "Manutenção" },
    { nome: "Relação (kit tração)", categoria: "Transmissão" },
    { nome: "Freios", categoria: "Freios" },
    { nome: "Carburação / injeção", categoria: "Motor" },
    { nome: "Elétrica de moto", categoria: "Elétrica" },
  ],
  outro: [
    { nome: "Serviço avulso", categoria: "Geral" },
    { nome: "Mão de obra", categoria: "Geral" },
    { nome: "Peça", categoria: "Peças" },
  ],
};

export function useServicosCatalogo(apenasAtivos = true) {
  const { contexto } = useAcesso();
  const { orgId, escopo, pronto } = useOrgAtiva();
  return useQuery({
    queryKey: ["servicos-catalogo", escopo],
    enabled: pronto,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("servicos_catalogo")
        .select("id, nome, categoria, descricao, valor_padrao, tempo_estimado_min, ativo")
        .filter("organization_id", orgId ? "eq" : "not.is", orgId)
        .order("nome");
      if (error) throw error;
      return (data ?? []) as ServicoCatalogo[];
    },

    select: (linhas) => (apenasAtivos ? linhas.filter((s) => s.ativo) : linhas),
  });
}

export function useOrganizacao() {
  return useQuery({
    queryKey: ["organizacao-atual"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("organizations")
        .select("id, nome, tipo_negocio, tipo_negocio_outro, meta_faturamento_mensal")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}
