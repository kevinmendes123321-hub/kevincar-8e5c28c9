import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useOrgAtiva } from "@/hooks/use-org-ativa";
import {
  Ban,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  MessageCircle,
  Plus,
  Trash2,
  TriangleAlert,
  Info,
  Loader2,
} from "lucide-react";




import { PageHeader } from "@/components/page-header";
import { RecursoGate } from "@/components/recurso-gate";
import { AgendaMes, AgendaSemana, ListaBloqueios } from "@/components/agenda/visoes";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/hooks/use-acesso";
import { brl, cn } from "@/lib/utils";
import { useOrganizacao, useServicosCatalogo } from "@/lib/servicos-catalogo";
import { dentroDoExpediente, descreverDia, useExpediente } from "@/lib/expediente";
import { configSegmento, rotuloItem } from "@/lib/segmento-item";
import { useAgendaConfig } from "@/lib/agenda-config";
import { MENSAGENS_AGENDA, mensagemAgenda } from "@/lib/agenda-mensagens";
import { enviarEmailAgenda } from "@/lib/email.functions";
import { linkWhatsapp } from "@/lib/os-mensagens";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@tanstack/react-router";

import {
  AGENDA_STATUS,
  agendaStatusDef,
  proximosStatus,
  STATUS_ENCERRADO,
  type AgendaStatus,
} from "@/lib/agenda-status";
import {
  checarConflito,
  horariosDisponiveis,
  ocupacoesDoDia,
} from "@/lib/agenda-conflitos";
import {
  dataLongaBR,
  diaISO,
  diasDaSemana,
  duracaoMin,
  hojeISO,
  horaLocal,
  limitesDoMes,
  mesLongoBR,
  montarInstante,
  MOTIVOS_BLOQUEIO,
  somarDias,
  somarMeses,
  somarMinutos,
  useAgendamentosPeriodo,
  useBloqueiosPeriodo,
  type Agendamento,
} from "@/lib/agenda";

export const Route = createFileRoute("/agenda")({
  head: () => ({
    meta: [
      { title: "Agenda | Gestor Pro" },
      {
        name: "description",
        content:
          "Agenda de horários por dia, semana e mês: horários livres, bloqueios e reagendamento sem conflito.",
      },
      { property: "og:title", content: "Agenda | Gestor Pro" },
      {
        property: "og:description",
        content: "Veja dia, semana e mês, bloqueie períodos e reagende sem conflito de horário.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RecursoGate feature="agenda">
      <AgendaPage />
    </RecursoGate>
  ),
});

type Visao = "dia" | "semana" | "mes";

type FormState = {
  id: string | null;
  dia: string;
  hora: string;
  duracao: string;
  clienteId: string;
  itemId: string;
  servicoId: string;
  responsavelId: string;
  titulo: string;
  status: AgendaStatus;
  observacao: string;
};

type FormBloqueio = {
  dia: string;
  inicio: string;
  fim: string;
  motivo: string;
  responsavelId: string;
  descricao: string;
};

const SEM = "sem";

function formVazio(dia: string): FormState {
  return {
    id: null,
    dia,
    hora: "09:00",
    duracao: "60",
    clienteId: SEM,
    itemId: SEM,
    servicoId: SEM,
    responsavelId: SEM,
    titulo: "",
    status: "agendado",
    observacao: "",
  };
}

const bloqueioVazio = (dia: string): FormBloqueio => ({
  dia,
  inicio: "08:00",
  fim: "18:00",
  motivo: "feriado",
  responsavelId: SEM,
  descricao: "",
});

const horaDoISO = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function AgendaPage() {
  const qc = useQueryClient();
  const { pode, contexto } = useAcesso();
  const { orgId, escopo, pronto } = useOrgAtiva();
  const podeEditar = pode("os.criar");
  const { data: org } = useOrganizacao();
  const segmento = configSegmento(org?.tipo_negocio);

  const [visao, setVisao] = useState<Visao>("dia");
  const [dia, setDia] = useState(hojeISO());
  const [aberto, setAberto] = useState(false);
  const [form, setForm] = useState<FormState>(() => formVazio(hojeISO()));
  const [abertoBloqueio, setAbertoBloqueio] = useState(false);
  const [formBloqueio, setFormBloqueio] = useState<FormBloqueio>(() => bloqueioVazio(hojeISO()));

  const periodo = useMemo(() => {
    if (visao === "dia") return { de: dia, ate: dia };
    if (visao === "semana") {
      const dias = diasDaSemana(dia);
      return { de: dias[0] as string, ate: dias[6] as string };
    }
    const { primeiro, ultimo } = limitesDoMes(dia);
    return { de: somarDias(primeiro, -7), ate: somarDias(ultimo, 7) };
  }, [visao, dia]);

  const { data: agendamentos = [], isLoading } = useAgendamentosPeriodo(periodo.de, periodo.ate);
  const { data: bloqueios = [] } = useBloqueiosPeriodo(periodo.de, periodo.ate);
  const { data: servicos = [] } = useServicosCatalogo();
  const { data: expediente = [] } = useExpediente();
  const { data: configAgenda } = useAgendaConfig();

  // Histórico de faltas por cliente (protege contra no-show recorrente).
  const { data: faltas = new Map<string, number>() } = useQuery({
    enabled: pronto,
    queryKey: ["agenda-faltas", escopo],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agendamentos")
        .select("cliente_id")
        .filter("organization_id", orgId ? "eq" : "not.is", orgId)
        .eq("status", "nao_compareceu")
        .not("cliente_id", "is", null);
      if (error) throw error;
      const mapa = new Map<string, number>();
      for (const linha of (data ?? []) as { cliente_id: string }[]) {
        mapa.set(linha.cliente_id, (mapa.get(linha.cliente_id) ?? 0) + 1);
      }
      return mapa;
    },
  });

  // Números das OS já geradas a partir de agendamentos deste período.
  const idsOS = useMemo(
    () => agendamentos.map((a) => a.lancamento_id).filter(Boolean) as string[],
    [agendamentos],
  );
  const { data: numerosOS = new Map<string, number>() } = useQuery({
    queryKey: ["agenda-os", idsOS.join(","), escopo],
    enabled: idsOS.length > 0 && pronto,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("os_operacional")
        .select("id, numero")
        .filter("organization_id", orgId ? "eq" : "not.is", orgId)
        .in("id", idsOS);
      if (error) throw error;
      return new Map(
        ((data ?? []) as { id: string; numero: number | null }[]).map((l) => [l.id, l.numero ?? 0]),
      );
    },
  });


  const { data: clientes = [] } = useQuery({
    enabled: pronto,
    queryKey: ["clientes", escopo],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select("id, nome, telefone, ativo")
        .filter("organization_id", orgId ? "eq" : "not.is", orgId)
        .order("nome");
      if (error) throw error;
      return (data ?? []) as { id: string; nome: string; telefone: string | null; ativo: boolean }[];
    },
  });

  const { data: itens = [] } = useQuery({
    enabled: pronto,
    queryKey: ["veiculos-agenda", escopo],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("veiculos")
        .select("id, nome_item, placa, marca, modelo, cliente_id")
        .filter("organization_id", orgId ? "eq" : "not.is", orgId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as {
        id: string;
        nome_item: string | null;
        placa: string | null;
        marca: string | null;
        modelo: string | null;
        cliente_id: string | null;
      }[];
    },
  });

  const { data: equipe = [] } = useQuery({
    enabled: pronto,
    queryKey: ["funcionarios", escopo],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("funcionarios")
        .select("id, nome, funcao, ativo")
        .filter("organization_id", orgId ? "eq" : "not.is", orgId)
        .order("nome");
      if (error) throw error;
      return (data ?? []) as { id: string; nome: string; funcao: string | null; ativo: boolean }[];
    },
  });


  const nomeCliente = useMemo(() => new Map(clientes.map((c) => [c.id, c.nome])), [clientes]);
  const nomeItem = useMemo(() => new Map(itens.map((i) => [i.id, rotuloItem(i)])), [itens]);
  const nomeServico = useMemo(() => new Map(servicos.map((s) => [s.id, s.nome])), [servicos]);
  const nomeResponsavel = useMemo(() => new Map(equipe.map((f) => [f.id, f.nome])), [equipe]);

  const itensDoCliente = useMemo(() => {
    if (form.clienteId === SEM) return itens;
    return itens.filter((i) => i.cliente_id === form.clienteId || i.id === form.itemId);
  }, [itens, form.clienteId, form.itemId]);

  const doDiaSelecionado = useMemo(
    () => agendamentos.filter((a) => diaISO(new Date(a.inicio)) === dia),
    [agendamentos, dia],
  );
  const bloqueiosDoDia = useMemo(
    () => bloqueios.filter((b) => diaISO(new Date(b.inicio)) === dia),
    [bloqueios, dia],
  );

  const descrever = (a: Agendamento) => ({
    titulo:
      a.titulo || (a.servico_id ? (nomeServico.get(a.servico_id) ?? "") : "") || "Atendimento",
    detalhe:
      [
        a.cliente_id ? nomeCliente.get(a.cliente_id) : null,
        a.veiculo_id ? nomeItem.get(a.veiculo_id) : null,
        a.responsavel_id ? nomeResponsavel.get(a.responsavel_id) : null,
      ]
        .filter(Boolean)
        .join(" · ") || `Sem cliente ou ${segmento.rotulo.toLowerCase()} vinculado`,
  });

  // Ocupações do dia do formulário (agendamentos + bloqueios), ignorando o próprio registro.
  const ocupacoesForm = useMemo(() => {
    const doDia = agendamentos.filter((a) => diaISO(new Date(a.inicio)) === form.dia);
    const bl = bloqueios.filter((b) => diaISO(new Date(b.inicio)) === form.dia);
    return ocupacoesDoDia(doDia, bl, form.id);
  }, [agendamentos, bloqueios, form.dia, form.id]);

  const duracaoForm = Math.max(5, Number(form.duracao) || 60);
  const responsavelForm = form.responsavelId === SEM ? null : form.responsavelId;

  const livres = useMemo(
    () => horariosDisponiveis(expediente, form.dia, duracaoForm, ocupacoesForm, responsavelForm),
    [expediente, form.dia, duracaoForm, ocupacoesForm, responsavelForm],
  );

  const conflito = useMemo(
    () => checarConflito(ocupacoesForm, form.dia, form.hora, duracaoForm, responsavelForm),
    [ocupacoesForm, form.dia, form.hora, duracaoForm, responsavelForm],
  );

  const salvar = useMutation({
    mutationFn: async (dados: FormState) => {
      const minutos = Math.max(5, Number(dados.duracao) || 60);
      const diaSemana = new Date(`${dados.dia}T12:00:00`).getDay();
      const checagem = dentroDoExpediente(expediente, diaSemana, dados.hora, minutos);
      if (!checagem.ok) throw new Error(checagem.mensagem ?? "Fora do expediente");

      const { data: idNovo, error } = await supabase.rpc("agendar_horario", {
        _inicio: montarInstante(dados.dia, dados.hora),
        _fim: montarInstante(dados.dia, somarMinutos(dados.hora, minutos)),
        _id: dados.id,
        _cliente_id: dados.clienteId === SEM ? null : dados.clienteId,
        _veiculo_id: dados.itemId === SEM ? null : dados.itemId,
        _servico_id: dados.servicoId === SEM ? null : dados.servicoId,
        _responsavel_id: dados.responsavelId === SEM ? null : dados.responsavelId,
        _titulo: dados.titulo.trim() || null,
        _status: dados.status,
        _observacao: dados.observacao.trim() || null,
      } as never);
      if (error) throw new Error(error.message);

      // Sinal padrão da empresa é aplicado apenas em agendamentos novos.
      if (!dados.id && configAgenda?.sinal_padrao && idNovo) {
        await supabase
          .from("agendamentos")
          .update({
            sinal_solicitado: true,
            sinal_valor: configAgenda.sinal_valor_padrao,
          })
          .eq("id", idNovo as unknown as string);
      }
    },
    onSuccess: (_d, dados) => {
      toast.success(dados.id ? "Agendamento atualizado" : "Agendamento criado");
      qc.invalidateQueries({ queryKey: ["agendamentos"] });
      setAberto(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const criarOS = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.rpc("criar_os_do_agendamento", {
        _agendamento_id: id,
      } as never);
      if (error) throw new Error(error.message);
      return data as unknown as string;
    },
    onSuccess: () => {
      toast.success("Ordem de serviço criada a partir do agendamento.");
      qc.invalidateQueries({ queryKey: ["agendamentos"] });
      qc.invalidateQueries({ queryKey: ["lancamentos"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const marcarSinal = useMutation({
    mutationFn: async ({ id, pago }: { id: string; pago: boolean }) => {
      const { error } = await supabase
        .from("agendamentos")
        .update({ sinal_status: pago ? "pago" : "pendente" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agendamentos"] }),
    onError: (e: Error) => toast.error(e.message),
  });


  const mudarStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AgendaStatus }) => {
      const { error } = await supabase.from("agendamentos").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agendamentos"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agendamentos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Agendamento excluído");
      qc.invalidateQueries({ queryKey: ["agendamentos"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const salvarBloqueio = useMutation({
    mutationFn: async (dados: FormBloqueio) => {
      const inicio = montarInstante(dados.dia, dados.inicio);
      const fim = montarInstante(dados.dia, dados.fim);
      if (new Date(fim) <= new Date(inicio)) {
        throw new Error("O horário final precisa ser maior que o inicial.");
      }
      const { error } = await supabase.from("agenda_bloqueios").insert({
        inicio,
        fim,
        motivo: dados.motivo,
        descricao: dados.descricao.trim() || null,
        responsavel_id: dados.responsavelId === SEM ? null : dados.responsavelId,
      } as never);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Bloqueio criado");
      qc.invalidateQueries({ queryKey: ["agenda-bloqueios"] });
      setAbertoBloqueio(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removerBloqueio = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agenda_bloqueios").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Bloqueio removido");
      qc.invalidateQueries({ queryKey: ["agenda-bloqueios"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Quantos agendamentos ativos ficariam dentro do bloqueio que está sendo criado.
  const afetadosPeloBloqueio = useMemo(() => {
    const ini = new Date(montarInstante(formBloqueio.dia, formBloqueio.inicio)).getTime();
    const fim = new Date(montarInstante(formBloqueio.dia, formBloqueio.fim)).getTime();
    const alvo = formBloqueio.responsavelId === SEM ? null : formBloqueio.responsavelId;
    return agendamentos.filter((a) => {
      if (STATUS_ENCERRADO.includes(a.status)) return false;
      if (alvo && a.responsavel_id !== alvo) return false;
      const aIni = new Date(a.inicio).getTime();
      const aFim = new Date(a.fim).getTime();
      return aIni < fim && aFim > ini;
    }).length;
  }, [agendamentos, formBloqueio]);

  const linkConfirmacao = (a: Agendamento) =>
    typeof window === "undefined" ? "" : `${window.location.origin}/confirmar/${a.token_publico}`;

  async function enviarLembreteEmail(a: Agendamento) {
    try {
      const r = await enviarEmailAgenda({
        data: {
          agendamento_id: a.id,
          base_url: typeof window === "undefined" ? undefined : window.location.origin,
        },
      });
      if (r.enviado) toast.success("Lembrete enviado por e-mail.");
      else if (r.motivo === "cliente_sem_email" || r.motivo === "sem_cliente")
        toast.error("Este cliente não tem e-mail cadastrado.");
      else toast.error("Não foi possível enviar o e-mail agora.");
    } catch {
      toast.error("Não foi possível enviar o e-mail agora.");
    }
  }

  function abrirWhatsapp(a: Agendamento, tipo: (typeof MENSAGENS_AGENDA)[number]["tipo"]) {
    (supabase as any)
      .from("message_templates")
      .select("template")
      .eq("tipo", `agendamento_${tipo}`)
      .single()
      .then(({ data }: any) => {
        const cliente = a.cliente_id ? clientes.find((c) => c.id === a.cliente_id) : undefined;
        const texto = mensagemAgenda(tipo, {
          empresa: org?.nome ?? "nossa equipe",
          cliente: cliente?.nome ?? null,
          titulo: descrever(a).titulo,
          item: a.veiculo_id ? (nomeItem.get(a.veiculo_id) ?? null) : null,
          inicio: a.inicio,
          link: tipo === "cancelado" ? null : linkConfirmacao(a),
          sinalValor: Number(a.sinal_valor),
        }, data?.template);
        window.open(linkWhatsapp(cliente?.telefone, texto), "_blank", "noopener");
      });
  }


  async function copiarLink(a: Agendamento) {
    try {
      await navigator.clipboard.writeText(linkConfirmacao(a));
      toast.success("Link de confirmação copiado.");
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  }


  function abrirNovo(horaSugerida?: string) {
    setForm({ ...formVazio(dia), hora: horaSugerida ?? livresDoDia(dia) });
    setAberto(true);
  }

  function livresDoDia(d: string) {
    const doDia = agendamentos.filter((a) => diaISO(new Date(a.inicio)) === d);
    const bl = bloqueios.filter((b) => diaISO(new Date(b.inicio)) === d);
    const opcoes = horariosDisponiveis(expediente, d, 60, ocupacoesDoDia(doDia, bl), null);
    return opcoes[0] ?? "09:00";
  }

  function abrirEdicao(a: Agendamento) {
    setForm({
      id: a.id,
      dia: diaISO(new Date(a.inicio)),
      hora: horaDoISO(a.inicio),
      duracao: String(duracaoMin(a.inicio, a.fim) || 60),
      clienteId: a.cliente_id ?? SEM,
      itemId: a.veiculo_id ?? SEM,
      servicoId: a.servico_id ?? SEM,
      responsavelId: a.responsavel_id ?? SEM,
      titulo: a.titulo ?? "",
      status: a.status,
      observacao: a.observacao ?? "",
    });
    setAberto(true);
  }

  function escolherServico(id: string) {
    const servico = servicos.find((s) => s.id === id);
    const estimado = (servico as { tempo_estimado_min?: number | null } | undefined)
      ?.tempo_estimado_min;
    setForm((f) => ({
      ...f,
      servicoId: id,
      duracao: estimado ? String(estimado) : f.duracao,
      titulo: f.titulo || (servico?.nome ?? ""),
    }));
  }

  function navegar(passo: number) {
    if (visao === "dia") setDia((d) => somarDias(d, passo));
    else if (visao === "semana") setDia((d) => somarDias(d, passo * 7));
    else setDia((d) => somarMeses(d, passo));
  }

  const rotuloPeriodo = useMemo(() => {
    if (visao === "mes") return mesLongoBR(dia);
    if (visao === "semana") {
      const inicio = diasDaSemana(dia)[0] as string;
      return `Semana de ${new Date(`${inicio}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}`;
    }
    return dataLongaBR(dia);
  }, [visao, dia]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agenda"
        subtitle="Dia, semana e mês — com horários livres, bloqueios e reagendamento"
        actions={
          podeEditar ? (
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setFormBloqueio(bloqueioVazio(dia));
                  setAbertoBloqueio(true);
                }}
              >
                <Ban className="h-4 w-4" /> Bloquear
              </Button>
              <Button onClick={() => abrirNovo()}>
                <Plus className="h-4 w-4" /> Novo agendamento
              </Button>
            </div>
          ) : null
        }
      />

      <Card className="border-border/40 shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:w-auto">
              <Button 
                variant="outline" 
                size="icon" 
                onClick={() => navegar(-1)} 
                aria-label="Anterior"
                className="h-9 w-9 shrink-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              
              <div className="relative flex min-w-0 flex-1 items-center justify-center rounded-md border border-input bg-background px-3 h-9 text-center">
                <input
                  type="date"
                  value={dia}
                  onChange={(e) => setDia(e.target.value || hojeISO())}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
                <span className="flex min-w-0 flex-1 items-center justify-center truncate whitespace-nowrap px-1 text-sm font-bold leading-none sm:text-base">
                  <span className="sm:hidden">
                    {rotuloPeriodo
                      .replace(/,.*$/, "") // Remove o dia da semana se houver
                      .replace(/ de [0-9]{4}/, "")
                      .replace(/ de /g, " ")
                      .trim()} {dia.slice(0, 4)}
                  </span>
                  <span className="hidden sm:inline">{rotuloPeriodo}</span>
                </span>
              </div>

              <Button 
                variant="outline" 
                size="icon" 
                onClick={() => navegar(1)} 
                aria-label="Próximo"
                className="h-9 w-9 shrink-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setDia(hojeISO())}
                className="h-9 font-medium"
              >
                Hoje
              </Button>
              <div className="h-6 w-[1px] bg-border/60 mx-1 hidden sm:block" />
              <Tabs value={visao} onValueChange={(v) => setVisao(v as Visao)} className="ml-auto sm:ml-0">
                <TabsList className="h-9">
                  <TabsTrigger value="dia" className="h-7 text-xs px-3">Dia</TabsTrigger>
                  <TabsTrigger value="semana" className="h-7 text-xs px-3">Semana</TabsTrigger>
                  <TabsTrigger value="mes" className="h-7 text-xs px-3">Mês</TabsTrigger>
                </TabsList>
              </Tabs>
              {visao === "dia" && (
                <span className="ml-2 hidden text-xs font-semibold text-muted-foreground lg:inline-block">
                  {rotuloPeriodo}
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando agenda…</p>
      ) : visao === "semana" ? (
        <AgendaSemana
          dias={diasDaSemana(dia)}
          agendamentos={agendamentos}
          bloqueios={bloqueios}
          diaAtual={dia}
          descrever={descrever}
          onSelecionarDia={(d) => {
            setDia(d);
            setVisao("dia");
          }}
          onAbrir={abrirEdicao}
        />
      ) : visao === "mes" ? (
        <AgendaMes
          dia={dia}
          agendamentos={agendamentos}
          bloqueios={bloqueios}
          onSelecionarDia={(d) => {
            setDia(d);
            setVisao("dia");
          }}
        />
      ) : (
        <div className="space-y-3">
          <ListaBloqueios
            bloqueios={bloqueiosDoDia}
            nomeResponsavel={(id) =>
              id ? (nomeResponsavel.get(id) ?? "Responsável") : "Empresa inteira"
            }
            podeEditar={podeEditar}
            onRemover={(id) => removerBloqueio.mutate(id)}
          />

          {doDiaSelecionado.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-start gap-3 p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary dark:bg-muted dark:border-none dark:text-muted-foreground">
                  <CalendarDays className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold">Nenhum horário marcado neste dia</p>
                  <p className="text-sm text-muted-foreground">
                    Crie um agendamento com cliente, serviço e responsável. Nada é cobrado e nada
                    vira ordem de serviço automaticamente.
                  </p>
                </div>
                {podeEditar && (
                  <Button onClick={() => abrirNovo()}>
                    <Plus className="h-4 w-4" /> Novo agendamento
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            doDiaSelecionado.map((a) => {
              const def = agendaStatusDef(a.status);
              const info = descrever(a);
              const proximos = proximosStatus(a.status);
              const faltasCliente = a.cliente_id ? (faltas.get(a.cliente_id) ?? 0) : 0;
              const numeroOS = a.lancamento_id ? numerosOS.get(a.lancamento_id) : undefined;
              return (
                <Card key={a.id} className="border-border bg-card shadow-sm dark:border-primary/5 dark:bg-card/50">
                  <CardContent className="flex flex-wrap items-center gap-3 p-4">
                    <div className="flex min-w-[92px] flex-col">
                      <span className="text-lg font-bold text-foreground">
                        {horaLocal(a.inicio)}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" /> {duracaoMin(a.inicio, a.fim)} min
                      </span>
                    </div>
                    <div className="min-w-[180px] flex-1">
                      <p className="font-semibold text-foreground">{info.titulo}</p>
                      <p className="text-sm text-muted-foreground">{info.detalhe}</p>
                      {a.observacao && (
                        <p className="mt-1 text-xs text-muted-foreground">{a.observacao}</p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        {faltasCliente > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                            <TriangleAlert className="h-3 w-3" />
                            {faltasCliente} falta{faltasCliente > 1 ? "s" : ""} no histórico
                          </span>
                        )}
                        {a.sinal_solicitado && (
                          <button
                            type="button"
                            disabled={!podeEditar}
                            onClick={() =>
                              marcarSinal.mutate({ id: a.id, pago: a.sinal_status !== "pago" })
                            }
                            className={cn(
                              "rounded-full px-2 py-0.5 text-xs font-medium",
                              a.sinal_status === "pago"
                                ? "bg-primary/10 text-primary"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            Sinal {brl(Number(a.sinal_valor))}
                            {a.sinal_status === "pago" ? " · recebido" : " · pendente"}
                          </button>
                        )}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
                        def.classe,
                      )}
                    >
                      {def.label}
                    </span>
                    {podeEditar && (
                      <div className="flex flex-wrap items-center gap-2">
                        {proximos.length > 0 && (
                          <Select
                            value=""
                            onValueChange={(v) =>
                              mudarStatus.mutate({ id: a.id, status: v as AgendaStatus })
                            }
                          >
                            <SelectTrigger className="w-[168px]">
                              <SelectValue placeholder="Mudar situação" />
                            </SelectTrigger>
                            <SelectContent>
                              {proximos.map((s) => (
                                <SelectItem key={s.value} value={s.value}>
                                  {s.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline">
                              <MessageCircle className="h-4 w-4" /> WhatsApp
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {MENSAGENS_AGENDA.map((m) => (
                              <DropdownMenuItem
                                key={m.tipo}
                                onClick={() => abrirWhatsapp(a, m.tipo)}
                              >
                                {m.label}
                              </DropdownMenuItem>
                            ))}
                            <DropdownMenuItem onClick={() => void enviarLembreteEmail(a)}>
                              Enviar lembrete por e-mail
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => copiarLink(a)}>
                              Copiar link de confirmação
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>

                        {a.lancamento_id ? (
                          <Button variant="outline" asChild>
                            <Link to="/ordens" search={{ busca: String(numeroOS ?? "") }}>
                              <FileText className="h-4 w-4" /> Ver OS
                            </Link>
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            disabled={criarOS.isPending}
                            onClick={() => criarOS.mutate(a.id)}
                          >
                            <FileText className="h-4 w-4" /> Gerar OS
                          </Button>
                        )}

                        <Button variant="outline" onClick={() => abrirEdicao(a)}>
                          Editar / reagendar
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => excluir.mutate(a.id)}
                          aria-label="Excluir agendamento"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[95vh] w-[95vw] max-w-[95vw] overflow-hidden flex flex-col p-0 sm:max-w-2xl rounded-[18px] border-primary/20 bg-card shadow-2xl">
          <DialogHeader className="p-6 pb-2">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CalendarDays className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <DialogTitle className="text-xl font-bold flex items-center gap-2 pr-4">
                  {form.id ? "Editar agendamento" : "Novo agendamento"}
                </DialogTitle>
                <p className="text-xs font-medium text-success uppercase tracking-wider">
                  Agenda Profissional
                </p>
              </div>
            </div>
            <DialogDescription className="mt-4 flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-xs leading-relaxed">
              <Info className="h-4 w-4 shrink-0 text-primary" />
              <span>
                Verifique a disponibilidade dos horários. Conflitos de agenda são destacados automaticamente.
              </span>
            </DialogDescription>
          </DialogHeader>


          <div className="flex-1 overflow-y-auto px-6 py-4 scrollbar-thin scrollbar-thumb-primary/20 scrollbar-track-transparent">
            <div className="grid gap-6">
              <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/10 p-4 shadow-inner dark:bg-muted/20">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="w-full space-y-1.5">
                    <Label htmlFor="ag-dia" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Data</Label>
                    <Input
                      id="ag-dia"
                      type="date"
                      className="safari-input-fix text-base bg-background/50 border-primary/10 rounded-xl"
                      value={form.dia}
                      onChange={(e) => setForm((f) => ({ ...f, dia: e.target.value }))}
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="w-full space-y-1.5">
                      <Label htmlFor="ag-hora" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Hora</Label>
                      <Input
                        id="ag-hora"
                        type="time"
                        className="safari-input-fix text-base bg-background/50 border-primary/10 rounded-xl"
                        value={form.hora}
                        onChange={(e) => setForm((f) => ({ ...f, hora: e.target.value }))}
                      />
                    </div>
                    <div className="w-full space-y-1.5">
                      <Label htmlFor="ag-dur" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Duração (min)</Label>
                      <Input
                        id="ag-dur"
                        type="number"
                        min={5}
                        step={5}
                        className="text-base bg-background/50 border-primary/10 rounded-xl"
                        value={form.duracao}
                        onChange={(e) => setForm((f) => ({ ...f, duracao: e.target.value }))}
                      />
                    </div>
                  </div>
                </div>

                {expediente.length > 0 && (
                  <p className="text-[10px] font-medium text-muted-foreground/70 italic px-1">
                    Expediente deste dia: {descreverDia(expediente, new Date(`${form.dia}T12:00:00`).getDay())}.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Horários livres</Label>
                {livres.length === 0 ? (
                  <p className="text-xs text-muted-foreground bg-muted/30 p-3 rounded-lg border border-dashed border-border/60">
                    Nenhum horário livre para esta duração neste dia.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2 max-w-full">
                    {livres.slice(0, 24).map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, hora: h }))}
                        className={cn(
                          "rounded-xl border border-primary/10 px-3 py-1.5 text-xs font-bold transition-all hover:bg-primary/5 min-w-[54px] shadow-sm",
                          form.hora === h 
                            ? "bg-primary text-primary-foreground border-primary shadow-md shadow-primary/20 scale-105" 
                            : "bg-background/40 text-muted-foreground hover:text-primary hover:border-primary/30",
                        )}
                      >
                        {h}
                      </button>
                    ))}
                    {livres.length > 24 && (
                      <span className="flex items-center text-[10px] font-bold text-muted-foreground/50 px-1 uppercase tracking-tighter">
                        +{livres.length - 24} mais
                      </span>
                    )}
                  </div>
                )}
              </div>

              {!conflito.ok && (
                <div className="flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-xs font-medium text-destructive border border-destructive/20 animate-in fade-in slide-in-from-top-1">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  {conflito.mensagem}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Cliente</Label>
                  <Select
                    value={form.clienteId}
                    onValueChange={(v) => setForm((f) => ({ ...f, clienteId: v, itemId: SEM }))}
                  >
                    <SelectTrigger className="rounded-xl bg-muted/30 border-primary/10 h-11">
                      <SelectValue placeholder="Sem cliente" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value={SEM}>Sem cliente</SelectItem>
                      {clientes
                        .filter((c) => c.ativo || c.id === form.clienteId)
                        .map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.nome}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">{segmento.rotulo}</Label>
                  <Select
                    value={form.itemId}
                    onValueChange={(v) => setForm((f) => ({ ...f, itemId: v }))}
                  >
                    <SelectTrigger className="rounded-xl bg-muted/30 border-primary/10 h-11">
                      <SelectValue placeholder={`Sem ${segmento.rotulo.toLowerCase()}`} />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value={SEM}>Sem {segmento.rotulo.toLowerCase()}</SelectItem>
                      {itensDoCliente.map((i) => (
                        <SelectItem key={i.id} value={i.id}>
                          {rotuloItem(i)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Serviço</Label>
                  <Select value={form.servicoId} onValueChange={escolherServico}>
                    <SelectTrigger className="rounded-xl bg-muted/30 border-primary/10 h-11">
                      <SelectValue placeholder="Sem serviço" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value={SEM}>Sem serviço</SelectItem>
                      {servicos.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Responsável</Label>
                  <Select
                    value={form.responsavelId}
                    onValueChange={(v) => setForm((f) => ({ ...f, responsavelId: v }))}
                  >
                    <SelectTrigger className="rounded-xl bg-muted/30 border-primary/10 h-11">
                      <SelectValue placeholder="Sem responsável" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value={SEM}>Sem responsável</SelectItem>
                      {equipe
                        .filter((f) => f.ativo || f.id === form.responsavelId)
                        .map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.nome}
                            {f.funcao ? ` · ${f.funcao}` : ""}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ag-titulo" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Título</Label>
                <Input
                  id="ag-titulo"
                  className="text-base rounded-xl bg-muted/30 border-primary/10 h-11"
                  value={form.titulo}
                  placeholder="Ex.: revisão, avaliação, orçamento"
                  onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Situação</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm((f) => ({ ...f, status: v as AgendaStatus }))}
                >
                  <SelectTrigger className="rounded-xl bg-muted/30 border-primary/10 h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {AGENDA_STATUS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 rounded-xl border border-border bg-muted/10 p-4 shadow-inner dark:bg-muted/20">
                <Label htmlFor="ag-obs" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Observações (opcional)</Label>
                <Textarea
                  id="ag-obs"
                  rows={3}
                  className="resize-none border-border bg-card rounded-xl text-base"
                  value={form.observacao}
                  placeholder="Detalhes adicionais..."
                  onChange={(e) => setForm((f) => ({ ...f, observacao: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="sticky bottom-0 bg-card p-6 pt-2 border-t mt-auto flex items-center justify-between gap-3 sm:justify-end">
            <Button 
              variant="outline" 
              onClick={() => setAberto(false)}
              className="rounded-xl border-primary/20 hover:bg-primary/5 font-bold"
            >
              Cancelar
            </Button>
            <Button
              onClick={() => salvar.mutate(form)}
              disabled={salvar.isPending || !conflito.ok}
              className="rounded-xl bg-success text-success-foreground hover:bg-success/90 shadow-lg shadow-success/20 font-bold px-8"
            >
              {salvar.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {form.id ? "Atualizar" : "Salvar agendamento"}
            </Button>

          </DialogFooter>
        </DialogContent>
      </Dialog>


      <Dialog open={abertoBloqueio} onOpenChange={setAbertoBloqueio}>
        <DialogContent className="max-h-[95vh] w-[95vw] max-w-[95vw] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bloquear período</DialogTitle>
            <DialogDescription>
              Feriado, reunião, ausência ou férias. Horários bloqueados deixam de aparecer como
              livres.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/10 p-4 shadow-inner dark:bg-muted/20">
              <div className="w-full space-y-1.5">
                <Label htmlFor="bl-dia" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Data</Label>
                <Input
                  id="bl-dia"
                  type="date"
                  className="safari-input-fix text-base"
                  value={formBloqueio.dia}
                  onChange={(e) => setFormBloqueio((f) => ({ ...f, dia: e.target.value }))}
                />
              </div>
              
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="w-full space-y-1.5">
                  <Label htmlFor="bl-ini" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Início</Label>
                  <Input
                    id="bl-ini"
                    type="time"
                    className="safari-input-fix text-base"
                    value={formBloqueio.inicio}
                    onChange={(e) => setFormBloqueio((f) => ({ ...f, inicio: e.target.value }))}
                  />
                </div>
                <div className="w-full space-y-1.5">
                  <Label htmlFor="bl-fim" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Fim</Label>
                  <Input
                    id="bl-fim"
                    type="time"
                    className="safari-input-fix text-base"
                    value={formBloqueio.fim}
                    onChange={(e) => setFormBloqueio((f) => ({ ...f, fim: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground">Motivo</Label>
              <Select
                value={formBloqueio.motivo}
                onValueChange={(v) => setFormBloqueio((f) => ({ ...f, motivo: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MOTIVOS_BLOQUEIO.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground">Aplicar a</Label>
              <Select
                value={formBloqueio.responsavelId}
                onValueChange={(v) => setFormBloqueio((f) => ({ ...f, responsavelId: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM}>Empresa inteira</SelectItem>
                  {equipe
                    .filter((f) => f.ativo)
                    .map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.nome}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bl-desc">Descrição</Label>
              <Input
                id="bl-desc"
                className="text-base"
                value={formBloqueio.descricao}
                placeholder="Opcional"
                onChange={(e) => setFormBloqueio((f) => ({ ...f, descricao: e.target.value }))}
              />
            </div>

            {afetadosPeloBloqueio > 0 && (
              <p className="flex items-start gap-2 rounded-md bg-warning/15 p-2 text-xs text-warning-foreground">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {afetadosPeloBloqueio} agendamento(s) já marcados caem dentro deste período. Eles
                não serão apagados — reagende ou cancele manualmente.
              </p>
            )}
          </div>

          <DialogFooter className="p-6 pt-0">
            <Button variant="outline" onClick={() => setAbertoBloqueio(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => salvarBloqueio.mutate(formBloqueio)}
              disabled={salvarBloqueio.isPending}
            >
              {salvarBloqueio.isPending ? "Salvando…" : "Bloquear"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
