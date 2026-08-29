import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/hooks/use-acesso";
import type { AgendaStatus } from "@/lib/agenda-status";
import { useOrgAtiva } from "@/hooks/use-org-ativa";

export type Agendamento = {
  id: string;
  cliente_id: string | null;
  veiculo_id: string | null;
  servico_id: string | null;
  responsavel_id: string | null;
  titulo: string | null;
  inicio: string;
  fim: string;
  status: AgendaStatus;
  origem: string;
  observacao: string | null;
  created_at: string;
  lancamento_id: string | null;
  token_publico: string;
  confirmado_em: string | null;
  cancelado_em: string | null;
  cancelado_por: string | null;
  lembrete_enviado_em: string | null;
  sinal_solicitado: boolean;
  sinal_valor: number;
  sinal_status: string;
};

const CAMPOS =
  "id, cliente_id, veiculo_id, servico_id, responsavel_id, titulo, inicio, fim, status, origem, observacao, created_at, lancamento_id, token_publico, confirmado_em, cancelado_em, cancelado_por, lembrete_enviado_em, sinal_solicitado, sinal_valor, sinal_status";


/** Data no formato YYYY-MM-DD, no fuso do navegador. */
export function diaISO(d: Date) {
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60_000).toISOString().slice(0, 10);
}

export function hojeISO() {
  return diaISO(new Date());
}

export function somarDias(dia: string, dias: number) {
  const d = new Date(`${dia}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return diaISO(d);
}

/** Converte dia + hora local em timestamp ISO. */
export function montarInstante(dia: string, hora: string) {
  return new Date(`${dia}T${hora}:00`).toISOString();
}

export function horaLocal(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function dataLongaBR(dia: string) {
  return new Date(`${dia}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export function somarMinutos(hora: string, minutos: number) {
  const [h = 0, m = 0] = hora.split(":").map(Number);
  const total = (h * 60 + m + minutos + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function duracaoMin(inicio: string, fim: string) {
  return Math.max(0, Math.round((new Date(fim).getTime() - new Date(inicio).getTime()) / 60000));
}

/** Primeiro dia (domingo) da semana que contém o dia informado. */
export function inicioDaSemana(dia: string) {
  const d = new Date(`${dia}T12:00:00`);
  d.setDate(d.getDate() - d.getDay());
  return diaISO(d);
}

export function diasDaSemana(dia: string) {
  const base = inicioDaSemana(dia);
  return Array.from({ length: 7 }, (_, i) => somarDias(base, i));
}

/** Primeiro e último dia do mês do dia informado. */
export function limitesDoMes(dia: string) {
  const d = new Date(`${dia}T12:00:00`);
  const primeiro = new Date(d.getFullYear(), d.getMonth(), 1, 12);
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12);
  return { primeiro: diaISO(primeiro), ultimo: diaISO(ultimo) };
}

export function somarMeses(dia: string, meses: number) {
  const d = new Date(`${dia}T12:00:00`);
  const alvo = new Date(d.getFullYear(), d.getMonth() + meses, 1, 12);
  const ultimo = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  alvo.setDate(Math.min(d.getDate(), ultimo));
  return diaISO(alvo);
}

export function mesLongoBR(dia: string) {
  return new Date(`${dia}T12:00:00`).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
}

export function dataCurtaBR(dia: string) {
  return new Date(`${dia}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

const limitesISO = (de: string, ate: string) => ({
  de: new Date(`${de}T00:00:00`).toISOString(),
  ate: new Date(`${ate}T23:59:59.999`).toISOString(),
});

/** Agendamentos entre dois dias (inclusive), ordenados por horário. */
export function useAgendamentosPeriodo(de: string, ate: string, habilitado = true) {
  const { contexto } = useAcesso();
  const { orgId, escopo, pronto } = useOrgAtiva();
  return useQuery({
    queryKey: ["agendamentos", de, ate, escopo],
    enabled: habilitado && pronto,
    queryFn: async () => {
      const { de: inicio, ate: fim } = limitesISO(de, ate);
      const { data, error } = await supabase
        .from("agendamentos")
        .select(CAMPOS)
        .filter("organization_id", orgId ? "eq" : "not.is", orgId)
        .gte("inicio", inicio)
        .lte("inicio", fim)
        .order("inicio", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as Agendamento[];
    },
  });
}


/** Agendamentos de um dia (ordenados por horário). */
export function useAgendamentosDoDia(dia: string, habilitado = true) {
  return useAgendamentosPeriodo(dia, dia, habilitado);
}

export type MotivoBloqueio =
  | "feriado"
  | "almoco"
  | "reuniao"
  | "ausencia"
  | "ferias"
  | "manutencao"
  | "indisponivel"
  | "outro";

export const MOTIVOS_BLOQUEIO: { value: MotivoBloqueio; label: string }[] = [
  { value: "feriado", label: "Feriado" },
  { value: "almoco", label: "Almoço excepcional" },
  { value: "reuniao", label: "Reunião" },
  { value: "ausencia", label: "Ausência" },
  { value: "ferias", label: "Férias" },
  { value: "manutencao", label: "Manutenção" },
  { value: "indisponivel", label: "Horário indisponível" },
  { value: "outro", label: "Outro motivo" },
];

export function rotuloMotivo(motivo: string | null) {
  return MOTIVOS_BLOQUEIO.find((m) => m.value === motivo)?.label ?? "Bloqueio";
}

export type Bloqueio = {
  id: string;
  responsavel_id: string | null;
  inicio: string;
  fim: string;
  motivo: string;
  descricao: string | null;
  created_at: string;
};

const CAMPOS_BLOQUEIO = "id, responsavel_id, inicio, fim, motivo, descricao, created_at";

/** Bloqueios que tocam o período informado. */
export function useBloqueiosPeriodo(de: string, ate: string, habilitado = true) {
  return useQuery({
    queryKey: ["agenda-bloqueios", de, ate],
    enabled: habilitado,
    queryFn: async () => {
      const { de: inicio, ate: fim } = limitesISO(de, ate);
      const { data, error } = await supabase
        .from("agenda_bloqueios")
        .select(CAMPOS_BLOQUEIO)
        .lt("inicio", fim)
        .gt("fim", inicio)
        .order("inicio", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as Bloqueio[];
    },
  });
}

