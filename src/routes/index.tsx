import { useEffect, useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Car,
  DollarSign,
  Wrench,
  AlertTriangle,
  Plus,
  Bell,
  Laptop,
  CalendarIcon,
  X,
  GripVertical,
  ArrowUp,
  ArrowDown,
  LayoutGrid,
  Check,
  RotateCcw,
  Sun,
  MoreHorizontal,
  ChevronDown,
} from "lucide-react";
import {
  format,
  parse,
  isWithinInterval,
  startOfDay,
  endOfDay,
  startOfMonth,
  endOfMonth,
  subMonths,
  subDays,
  isSameDay,
  isValid,
} from "date-fns";
import { ptBR } from "date-fns/locale";

import { brl, cn } from "@/lib/utils";
import { dataHojeSP } from "@/lib/dashboard-cache";

import { lerPreferencia, gravarPreferencia } from "@/lib/marca";
import { configSegmento } from "@/lib/segmento-item";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useOrganizacao } from "@/lib/servicos-catalogo";
import {
  calcularResumo,
  variacao,
  contaComoReceita,
  type Despesa,
  type ItemFinanceiro,
} from "@/lib/financeiro";
import { useAcesso } from "@/hooks/use-acesso";
import { useRealtimeLancamentos } from "@/hooks/use-realtime-lancamentos";
import { completarOS, origemOS } from "@/lib/os-consulta";
import { Sparkline } from "@/components/dashboard/sparkline";
import { Skeleton } from "@/components/ui/skeleton";
import { motion, AnimatePresence } from "framer-motion";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer
} from "recharts";


export const Route = createFileRoute("/")({
  validateSearch: (search) => {
    const result: { inicio?: string; fim?: string; tudo?: string } = {};
    if (typeof search["inicio"] === "string") result.inicio = search["inicio"];
    if (typeof search["fim"] === "string") result.fim = search["fim"];
    if (typeof search["tudo"] === "string") result.tudo = search["tudo"];
    return result;
  },

  head: () => ({
    meta: [
      { title: "Dashboard | Gestor Pro" },
      {
        name: "description",
        content:
          "Painel de gestão do seu negócio: faturamento do dia, serviços em andamento e itens em atendimento.",
      },
      { property: "og:title", content: "Dashboard | Gestor Pro" },
      {
        property: "og:description",
        content: "Faturamento, ordens de serviço e atendimentos em andamento em um só painel.",
      },
    ],
  }),
  component: Dashboard,
});


const ORDEM_PREF = "dashboard-kpi-order";


const valorTotal = (l: { valor?: number | null; valor_scanner?: number | null }) =>
  Number(l.valor ?? 0) + Number(l.valor_scanner ?? 0);

function parseISODate(value: string): Date | null {
  if (!value) return null;
  // Date-only strings must be read as local days, not UTC midnight.
  const somenteDia = value.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(somenteDia)) {
    const date = parse(somenteDia, "yyyy-MM-dd", new Date());
    return isValid(date) ? date : null;
  }
  const date = new Date(value);
  return isValid(date) ? date : null;
}

function Dashboard() {
  const navigate = useNavigate({ from: "/" });
  const search = useSearch({ from: "/" });

  const { temRecurso, contexto, pode } = useAcesso();
  const podeFinanceiro = pode("financeiro.ver");

  useRealtimeLancamentos();

  const { data: lancamentos = [], isLoading: carregandoLancamentos } = useQuery({
    queryKey: ["lancamentos", podeFinanceiro],
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from(origemOS(podeFinanceiro))
        .select("*");
      if (error) throw error;
      return completarOS((data ?? []) as any[]) as any[];
    },
  });

  const { data: itensFin = [], isLoading: carregandoItens } = useQuery({
    enabled: podeFinanceiro,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    queryKey: ["lancamento-itens-todos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lancamento_itens")
        .select("lancamento_id, nome, tipo, valor, quantidade, custo_unitario");
      if (error) throw error;
      return (data ?? []) as unknown as ItemFinanceiro[];
    },
  });

  const cfgItem = configSegmento((contexto as any)?.organizacao_segmento);
  const financeiroAvancado = temRecurso("financeiro_avancado");

  const { data: despesasTodas = [], isLoading: carregandoDespesas } = useQuery({
    enabled: financeiroAvancado && podeFinanceiro,
    queryKey: ["despesas"],
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase.from("despesas").select("*");
      if (error) throw error;
      return (data ?? []) as unknown as Despesa[];
    },
  });


  const { data: organizacao, isLoading: carregandoOrganizacao } = useOrganizacao();

  // Enquanto a primeira carga não termina, mostramos Skeleton no lugar de
  // valores provisórios zerados. Refetch em segundo plano não ativa o skeleton.
  const carregando =
    carregandoLancamentos || carregandoItens || carregandoDespesas || carregandoOrganizacao;


  const [calendarOpen, setCalendarOpen] = useState(false);
  const [desktopCalendarOpen, setDesktopCalendarOpen] = useState(false);
  const [rascunho, setRascunho] = useState<DateRange | undefined>(undefined);
  const [campoData, setCampoData] = useState<"inicio" | "fim">("inicio");

  const inicio = search["inicio"] ? parseISODate(search["inicio"]) : null;
  const fim = search["fim"] ? parseISODate(search["fim"]) : null;

  // Data de referência no fuso oficial (America/Sao_Paulo), para que lançamentos
  // salvos após as 21h continuem contando como "hoje".
  const hojeISO = dataHojeSP();
  const hoje = useMemo(() => parse(hojeISO, "yyyy-MM-dd", new Date()), [hojeISO]);

  const mostrarTudo = search["tudo"] === "1";

  const range = useMemo(() => {
    if (inicio && fim) {
      return { start: startOfDay(inicio), end: endOfDay(fim) };
    }
    if (mostrarTudo) return undefined;
    // Mês corrente inteiro: lançamentos de hoje e com data futura dentro do mês
    // também entram nos indicadores.
    return { start: startOfMonth(hoje), end: endOfMonth(hoje) };
  }, [inicio, fim, mostrarTudo, hoje]);


  const dbFiltrados = useMemo(() => {
    if (!range) return lancamentos;
    return lancamentos.filter((l) => {
      const date = parseISODate(l.data);
      if (!date) return false;
      return isWithinInterval(date, range);
    });
  }, [lancamentos, range]);

  const faturamentoMensal = useMemo(() => {
    const meses: { dia: string; valor: number }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const ref = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const valor = dbFiltrados
        .filter((l) => {
          const d = parseISODate(l.data);
          return (
            !!d && d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear()
          );
        })
        .reduce((a, l) => a + valorTotal(l), 0);
      meses.push({ dia: format(ref, "MMM", { locale: ptBR }), valor });
    }
    return meses;
  }, [dbFiltrados, hoje]);

  const maxValor = Math.max(...faturamentoMensal.map((d) => d.valor), 1);

  // Faturamento: só OS de receita (exclui orçamento, recusado, cancelado) e
  // sem garantia/cortesia — mesmo filtro usado em src/lib/financeiro.ts.
  const osReceita = dbFiltrados.filter((l) => contaComoReceita(l.status));
  const osFaturaveis = osReceita.filter(
    (l) => l.situacao_pagamento !== "garantia" && l.situacao_pagamento !== "cortesia",
  );

  const totalGeral = osFaturaveis.reduce((a, l) => a + valorTotal(l), 0);

  // Recebido somado diretamente (nunca por subtração).
  const recebido = osFaturaveis.reduce((a, l) => {
    const total = valorTotal(l);
    if (l.situacao_pagamento === "pago") return a + total;
    if (l.situacao_pagamento === "pago_parcialmente") return a + Number(l.valor_recebido ?? 0);
    if (!l.situacao_pagamento && l.pago) return a + total; // legado
    return a;
  }, 0);

  const pendente = Math.max(totalGeral - recebido, 0);


  const totalServicos = dbFiltrados.length;
  const totalScanner = dbFiltrados.reduce((a, l) => a + Number(l.valor_scanner ?? 0), 0);

  const emAndamento = useMemo(
    () =>
      dbFiltrados.filter((l) =>
        ["aprovado", "em_servico", "aguardando_peca"].includes(String(l.status ?? "")),
      ),
    [dbFiltrados],
  );

  const ultimos = useMemo(() => {
    return dbFiltrados
      .map((l) => ({
        id: l.id,
        data: format(parseISODate(l.data) ?? new Date(), "dd/MM"),
        descricao: l.descricao,
        tipo: "Serviço" as const,
        valor: Number(l.valor ?? 0),
        situacaoPagamento: l.situacao_pagamento,
        date: parseISODate(l.data),
      }))
      .filter((r) => r.date)
      .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0))
      .slice(0, 10);
  }, [dbFiltrados]);

  const faturadoHoje = useMemo(() => {
    return lancamentos
      .filter((l) => String(l.data ?? "").slice(0, 10) === hojeISO)
      .reduce((a, l) => a + Number(l.valor ?? 0) + Number(l.valor_scanner ?? 0), 0);
  }, [lancamentos, hojeISO]);



  const despesasFiltradas = useMemo(() => {
    if (!range) return despesasTodas;
    return despesasTodas.filter((d) => {
      const date = parseISODate(d.data);
      return !!date && isWithinInterval(date, range);
    });
  }, [despesasTodas, range]);

  const resumo = useMemo(
    () => calcularResumo(dbFiltrados, itensFin, despesasFiltradas),
    [dbFiltrados, itensFin, despesasFiltradas],
  );

  const mesPassado = useMemo(() => {
    const ref = subMonths(hoje, 1);
    const faixa = { start: startOfMonth(ref), end: endOfMonth(ref) };
    const os = lancamentos.filter((l) => {
      const d = parseISODate(l.data);
      return !!d && isWithinInterval(d, faixa);
    });
    const desp = despesasTodas.filter((d) => {
      const date = parseISODate(d.data);
      return !!date && isWithinInterval(date, faixa);
    });
    return calcularResumo(os, itensFin, desp);
  }, [lancamentos, itensFin, despesasTodas, hoje]);

  const mesAtualResumo = useMemo(() => {
    const faixa = { start: startOfMonth(hoje), end: endOfMonth(hoje) };
    const os = lancamentos.filter((l) => {
      const d = parseISODate(l.data);
      return !!d && isWithinInterval(d, faixa);
    });
    const desp = despesasTodas.filter((d) => {
      const date = parseISODate(d.data);
      return !!date && isWithinInterval(date, faixa);
    });
    return calcularResumo(os, itensFin, desp);
  }, [lancamentos, itensFin, despesasTodas, hoje]);

  const meta = Number(organizacao?.meta_faturamento_mensal ?? 0);
  const varFaturamento = variacao(mesAtualResumo.faturamento, mesPassado.faturamento);

  const kpis = useMemo(
    () =>
      [
        {
          id: "hoje",
          label: "Faturado hoje",
          valor: brl(faturadoHoje),
          sub: format(hoje, "dd/MM/yyyy"),
          icon: Sun,
          tone: "warning",
          sparkline: faturamentoMensal.slice(-5),
          variacao: 0, // Placeholder
          variacaoLabel: "vs ontem",
        },
        {
          id: "faturamento",
          label: "Faturamento total",
          valor: brl(totalGeral),
          sub: range
            ? `${format(range.start, "dd/MM/yyyy")} a ${format(range.end, "dd/MM/yyyy")}`
            : "Todo o período",
          icon: DollarSign,
          tone: "primary",
          sparkline: faturamentoMensal,
          variacao: varFaturamento ?? 0,
          variacaoLabel: "vs período anterior",
        },
        {
          id: "recebido",
          label: "Recebido",
          valor: brl(recebido),
          sub: "No período",
          icon: ArrowDown,
          tone: "success",
        },
        { 
          id: "pendente", 
          label: "Pendente", 
          valor: brl(pendente), 
          sub: "Em aberto", 
          icon: RotateCcw, 
          tone: "warning" 
        },
        {
          id: "servicos_total",
          label: "Lançamentos",
          valor: String(totalServicos),
          sub: "Lançamentos",
          icon: Wrench,
          tone: "primary",
          mini: true,
          variacao: 15,
        },
        {
          id: "clientes",
          label: "Clientes",
          valor: String(resumo.quantidade || 0), // Simplificado
          sub: "Clientes",
          icon: Car,
          tone: "primary",
          mini: true,
          variacao: 12,
        },
        {
          id: "servicos_andamento",
          label: "Serviços",
          valor: String(emAndamento.length),
          sub: "Serviços",
          icon: Wrench,
          tone: "primary",
          mini: true,
          variacao: 8,
        },
        {
          id: "ticket",
          label: "Ticket médio",
          valor: brl(resumo.ticketMedio),
          sub: "Ticket médio",
          icon: LayoutGrid,
          tone: "primary",
          mini: true,
          variacao: 20,
        },
        {
          id: "scanner",
          label: "Arrecadado com scanner",
          valor: brl(totalScanner),
          sub: "Total em scanner",
          icon: Laptop,
          tone: "accent",
        },
        {
          id: "veiculos",
          label: `${cfgItem.rotuloPlural} em andamento`,
          valor: String(emAndamento.length),
          sub: "Ordens abertas no período",
          icon: Car,
          tone: "primary",
        },
        {
          id: "despesas",
          label: "Despesas",
          valor: brl(resumo.despesas),
          sub: despesasTodas.length === 0 ? "Nenhuma despesa lançada" : "No período",
          icon: AlertTriangle,
          tone: "accent",
        },
        {
          id: "resultado",
          label: "Resultado estimado",
          valor: brl(resumo.resultado),
          sub: "Faturamento - custo de peças - despesas",
          icon: DollarSign,
          tone: "primary",
          sparkline: faturamentoMensal.map(d => ({ ...d, valor: d.valor * 0.7 })),
        },
        {
          id: "meta",
          label: "Meta do mês",
          valor: meta > 0 ? brl(meta) : "Não definida",
          sub:
            meta > 0
              ? `${Math.round((mesAtualResumo.faturamento / meta) * 100)}% atingido`
              : "Defina em Configurações",
          icon: LayoutGrid,
          tone: "accent",
        },
        {
          id: "comparacao",
          label: "Faturamento x mês anterior",
          valor:
            varFaturamento == null
              ? "Sem base"
              : `${varFaturamento >= 0 ? "+" : ""}${varFaturamento.toFixed(1)}%`,
          sub: `Mês anterior: ${brl(mesPassado.faturamento)}`,
          icon: varFaturamento != null && varFaturamento < 0 ? ArrowDown : ArrowUp,
          tone: "primary",
        },
      ] as const,
    [
      faturadoHoje,
      hoje,
      totalGeral,
      range,
      recebido,
      totalServicos,
      pendente,
      totalScanner,
      resumo,
      meta,
      mesAtualResumo,
      mesPassado,
      varFaturamento,
      cfgItem,
      emAndamento,
      despesasTodas,
      faturamentoMensal,
    ],
  );

  const idsOrdenadosTotal = useMemo(() => kpis.map((k) => k.id), [kpis]);
  const [ordem, setOrdem] = useState<string[]>(() => kpis.map((k) => k.id));
  const [editando, setEditando] = useState(false);
  const [arrastando, setArrastando] = useState<string | null>(null);

  useEffect(() => {
    try {
      const salvo = lerPreferencia(ORDEM_PREF);
      if (salvo) {
        const ids = JSON.parse(salvo) as string[];
        if (Array.isArray(ids)) setOrdem(ids.filter((id) => typeof id === "string"));
      }
    } catch {
      /* ignore */
    }
  }, []);

  function salvarOrdem(nova: string[]) {
    setOrdem(nova);
    try {
      gravarPreferencia(ORDEM_PREF, JSON.stringify(nova));
    } catch {
      /* ignore */
    }
  }

  const idsOrdenados = useMemo(() => {
    const validos = ordem.filter((id) => idsOrdenadosTotal.includes(id as (typeof idsOrdenadosTotal)[number]));
    const faltando = idsOrdenadosTotal.filter((id) => !validos.includes(id));
    return [...validos, ...faltando];
  }, [ordem, idsOrdenadosTotal]);

  // Cards avançados exigem o recurso financeiro_avancado; faturado/recebido/pendente
  // continuam visíveis em qualquer plano.
  const KPIS_AVANCADOS = ["despesas", "resultado", "ticket", "meta", "comparacao"];
  // Sem "financeiro.ver" o painel mostra apenas indicadores operacionais.
  const KPIS_FINANCEIROS = [
    "hoje",
    "faturamento",
    "recebido",
    "pendente",
    "scanner",
    "despesas",
    "resultado",
    "ticket",
    "meta",
    "comparacao",
  ];
  const kpisOrdenados = useMemo(
    () =>
      idsOrdenados
        .map((id) => kpis.find((k) => k.id === id)!)
        .filter(Boolean)
        .filter((k) => financeiroAvancado || !KPIS_AVANCADOS.includes(k.id))
        .filter((k) => podeFinanceiro || !KPIS_FINANCEIROS.includes(k.id))
        .filter((k) => !("mini" in k && !!k.mini)),
    [idsOrdenados, kpis, financeiroAvancado, podeFinanceiro],
  );

  function mover(index: number, delta: number) {
    const nova = [...idsOrdenados];
    const alvo = index + delta;
    if (alvo < 0 || alvo >= nova.length) return;
    const atual = nova[index]!;
    nova[index] = nova[alvo]!;
    nova[alvo] = atual;
    salvarOrdem(nova);
  }

  function soltarEm(id: string) {
    if (!arrastando || arrastando === id) return;
    const nova = idsOrdenados.filter((i) => i !== arrastando);
    const destino = nova.indexOf(id);
    nova.splice(destino, 0, arrastando);
    salvarOrdem(nova);
    setArrastando(null);
  }

  function restaurarPadrao() {
    salvarOrdem([...idsOrdenadosTotal]);
  }

  function aplicarPeriodo(de: Date, ate: Date) {
    navigate({
      search: {
        inicio: format(de, "yyyy-MM-dd"),
        fim: format(ate, "yyyy-MM-dd"),
      },
    });
    setRascunho(undefined);
    setCalendarOpen(false);
  }

  function limparFiltro() {
    navigate({ search: { tudo: "1" } });
    setRascunho(undefined);
    setCalendarOpen(false);
  }

  const labelFiltro = range
    ? isSameDay(range.start, range.end)
      ? format(range.start, "dd/MM/yyyy")
      : `${format(range.start, "dd/MM/yyyy")} - ${format(range.end, "dd/MM/yyyy")}`
    : "Todo o período";

  const selecionado: DateRange | undefined =
    rascunho ?? (range ? { from: range.start, to: range.end } : undefined);

  function selecionarData(data: Date | undefined) {
    if (!data) return;

    if (campoData === "inicio") {
      const fimAtual = selecionado?.to;
      setRascunho({
        from: data,
        to: fimAtual && fimAtual.getTime() >= data.getTime() ? fimAtual : undefined,
      });
      setCampoData("fim");
      return;
    }

    const inicioAtual = selecionado?.from;
    if (!inicioAtual) {
      setRascunho({ from: data, to: data });
    } else if (data.getTime() < inicioAtual.getTime()) {
      setRascunho({ from: data, to: inicioAtual });
    } else {
      setRascunho({ from: inicioAtual, to: data });
    }
  }

  const atalhos: { label: string; de: Date; ate: Date }[] = [
    { label: "Hoje", de: hoje, ate: hoje },
    { label: "Ontem", de: subDays(hoje, 1), ate: subDays(hoje, 1) },
    { label: "Últimos 7 dias", de: subDays(hoje, 6), ate: hoje },
    { label: "Últimos 30 dias", de: subDays(hoje, 29), ate: hoje },
    { label: "Mês atual", de: startOfMonth(hoje), ate: hoje },
    {
      label: "Mês passado",
      de: startOfMonth(subMonths(hoje, 1)),
      ate: endOfMonth(subMonths(hoje, 1)),
    },
  ];

  const conteudoCalendario = (
    <PopoverContent className="w-auto max-w-[92vw] p-0" align="end">
      <div className="grid grid-cols-2 gap-2 border-b p-3">
        {atalhos.map((a) => (
          <Button
            key={a.label}
            size="sm"
            variant="outline"
            onClick={() => aplicarPeriodo(a.de, a.ate)}
          >
            {a.label}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 px-3 pt-3">
        <Button
          type="button"
          variant={campoData === "inicio" ? "default" : "outline"}
          className="h-auto flex-col items-start gap-0.5 py-2"
          onClick={() => setCampoData("inicio")}
        >
          <span className="text-xs opacity-75">Data inicial</span>
          <span>{selecionado?.from ? format(selecionado.from, "dd/MM/yyyy") : "Selecionar"}</span>
        </Button>
        <Button
          type="button"
          variant={campoData === "fim" ? "default" : "outline"}
          className="h-auto flex-col items-start gap-0.5 py-2"
          onClick={() => setCampoData("fim")}
        >
          <span className="text-xs opacity-75">Data final</span>
          <span>{selecionado?.to ? format(selecionado.to, "dd/MM/yyyy") : "Selecionar"}</span>
        </Button>
      </div>
      <Calendar
        mode="single"
        defaultMonth={(campoData === "inicio" ? selecionado?.from : selecionado?.to) ?? hoje}
        selected={campoData === "inicio" ? selecionado?.from : selecionado?.to}
        onSelect={selecionarData}
        numberOfMonths={1}
        locale={ptBR}
        className="pointer-events-auto"
      />
      <div className="flex items-center justify-between gap-2 border-t p-3">
        <Button size="sm" variant="ghost" onClick={limparFiltro}>
          Todo o período
        </Button>
        <Button
          size="sm"
          disabled={!selecionado?.from}
          onClick={() => {
            if (!selecionado?.from) return;
            aplicarPeriodo(selecionado.from, selecionado.to ?? selecionado.from);
          }}
        >
          Aplicar
        </Button>
      </div>
    </PopoverContent>
  );

  function abrirCalendario() {
    setCampoData("inicio");
    setRascunho(undefined);
    setCalendarOpen(true);
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-10 px-2 pb-10 sm:px-0"
    >
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-7xl dark:text-white">Dashboard</h1>
          <p className="text-sm font-medium text-slate-500/80 dark:text-muted-foreground/80">
            {range
              ? `Período: ${format(range.start, "dd/MM/yyyy")} a ${format(range.end, "dd/MM/yyyy")}`
              : "Visão geral do negócio — todo o período"}
          </p>
        </div>

        <div className="grid grid-cols-[55%_45%] items-center gap-2 sm:flex sm:grid-cols-none">
          <Popover 
            open={desktopCalendarOpen} 
            onOpenChange={(aberto) => {
              setDesktopCalendarOpen(aberto);
              if (aberto) setCampoData("inicio");
            }}
          >
            <PopoverTrigger asChild>
              <Button 
                variant="outline" 
                className={cn(
                  "h-11 justify-between gap-1.5 rounded-xl border-slate-200 bg-white px-3 font-medium text-slate-900 transition-all hover:bg-slate-50 sm:h-12 sm:px-4 dark:border-primary/20 dark:bg-[#071A11] dark:text-[#F8FAF9] dark:hover:bg-[#0A2619]",
                  range && "border-primary/40 bg-slate-50 dark:bg-[#0A2619]"
                )}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <CalendarIcon className="h-4 w-4 shrink-0 text-primary dark:text-[#4ADE80]" />
                  <span className="truncate text-[13px] sm:text-sm">Período</span>
                </div>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-white/70" />
              </Button>
            </PopoverTrigger>
            {conteudoCalendario}
          </Popover>

          <Button 
            asChild
            className="h-11 gap-1.5 rounded-xl bg-[#22C55E] px-3 font-black text-[#031008] shadow-[0_0_15px_rgba(34,197,94,0.2)] transition-all hover:bg-[#16A34A] hover:translate-y-[-1px] active:scale-95 sm:h-12 sm:px-5"
          >
            <Link to="/ordens">
              <Plus className="h-4 w-4" strokeWidth={3} />
              <span className="text-[13px] sm:text-sm">Novo lançamento</span>
            </Link>
          </Button>
        </div>
      </div>


      {editando && (
        <p className="text-xs font-semibold text-slate-900 dark:text-muted-foreground">
          Arraste os cards pela alça ou use as setas para reordenar. A ordem fica salva neste
          dispositivo.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpisOrdenados.map((kpi, index) => {
          const hasSparkline = "sparkline" in kpi && !!kpi.sparkline;
          const isLarge = kpi.id === "faturamento" || kpi.id === "hoje";

          return (
            <motion.div
              key={kpi.id}
              layoutId={`kpi-${kpi.id}`}
              className={cn(
                "group relative overflow-hidden rounded-[2.5rem] border border-slate-200 bg-white p-[1px] shadow-sm transition-all duration-500 hover:border-primary/30 dark:border-white/5 dark:bg-[#06130D]/40 dark:shadow-2xl",
                isLarge && "sm:col-span-2",
                !editando && "cursor-pointer",
                editando && "cursor-move ring-1 ring-dashed ring-primary/40"
              )}
              draggable={editando}
              onDragStart={() => setArrastando(kpi.id)}
              onDragOver={(e) => {
                if (editando) e.preventDefault();
              }}
              onDrop={() => soltarEm(kpi.id)}
              onClick={() => {
                if (editando) return;
                
                // 1. Faturado hoje: Abrir os lançamentos filtrados somente pela data de hoje.
                if (kpi.id === "hoje") {
                  const dataHoje = format(hoje, "yyyy-MM-dd");
                  navigate({ to: "/ordens", search: { inicio: dataHoje, fim: dataHoje } });
                  return;
                }

                // 2. Faturamento total: Abrir todos os lançamentos referentes ao período atualmente selecionado.
                // 3. Recebido: Abrir os lançamentos pagos do período selecionado.
                // 4. Pendente: Abrir os lançamentos pendentes ou em aberto do período selecionado.
                if (kpi.id === "faturamento" || kpi.id === "recebido" || kpi.id === "pendente") {
                  const searchParams: any = {
                    inicio: range?.start ? format(range.start, "yyyy-MM-dd") : undefined,
                    fim: range?.end ? format(range.end, "yyyy-MM-dd") : undefined
                  };
                  if (kpi.id === "recebido") searchParams.pago = "sim";
                  if (kpi.id === "pendente") searchParams.pago = "nao";
                  navigate({ to: "/ordens", search: searchParams });
                  return;
                }

                // 5. Arrecadado com scanner: Abrir os lançamentos referentes aos serviços de scanner.
                if (kpi.id === "scanner") {
                  navigate({ to: "/ordens", search: { busca: "scanner" } });
                  return;
                }

                // 6. Veículos em andamento: Abrir as ordens ou lançamentos referentes aos veículos que ainda estão em andamento.
                if (kpi.id === "veiculos" || kpi.id === "servicos_andamento") {
                  navigate({ to: "/ordens", search: { status: "em_servico" } });
                  return;
                }

                // 7. Despesas: Abrir a listagem de despesas do período selecionado.
                if (kpi.id === "despesas") {
                  navigate({ to: "/relatorios" });
                  return;
                }

                // 8. Meta do mês: Abrir diretamente a página Configurações e posicionar o usuário na seção “Meta do mês”.
                if (kpi.id === "meta") {
                  navigate({ to: "/configuracoes", hash: "meta-mensal" });
                  return;
                }

                // 9. Faturamento x mês anterior: Abrir os lançamentos do mês anterior.
                if (kpi.id === "comparacao") {
                  const ref = subMonths(hoje, 1);
                  const dataInicio = format(startOfMonth(ref), "yyyy-MM-dd");
                  const dataFim = format(endOfMonth(ref), "yyyy-MM-dd");
                  navigate({ to: "/ordens", search: { inicio: dataInicio, fim: dataFim } });
                  return;
                }
              }}
            >
              <div className="relative h-full w-full rounded-[2.4rem] bg-white transition-colors duration-500 group-hover:bg-slate-50 dark:bg-[#06130D]/60 dark:backdrop-blur-2xl dark:group-hover:bg-[#0A1F15]/80">
                <Card className="border-none bg-transparent shadow-none">
                  {isLarge && (
                    <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/5 blur-3xl" />
                  )}

                  <CardContent className="relative flex flex-col gap-4 p-5 sm:p-6">
                    <div className="flex items-start justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[10px] font-black uppercase tracking-[0.1em] text-slate-500 dark:text-muted-foreground/60">
                          {kpi.label}
                        </p>
                        <div className="mt-2 flex items-baseline gap-2">
                          {carregando ? (
                            <Skeleton
                              className={cn(
                                "w-32",
                                isLarge ? "h-9 sm:h-10" : "h-8 sm:h-9",
                              )}
                            />
                          ) : (
                            <p className={cn(
                              "truncate font-black tracking-tighter text-slate-900 dark:text-white",
                              isLarge ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl"
                            )}>
                              {kpi.valor}
                            </p>
                          )}
                        </div>
                      </div>
                      {!editando && (
                        <div
                          className={cn(
                            "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-inner transition-transform group-hover:scale-110",
                            "bg-primary/10 text-primary dark:bg-primary/10 dark:text-primary",
                          )}
                        >
                          <kpi.icon className="h-6 w-6" strokeWidth={2.5} />
                        </div>
                      )}
                      {editando && (
                        <GripVertical className="h-5 w-5 shrink-0 text-muted-foreground/50" />
                      )}
                    </div>

                    {hasSparkline && (
                      <div className="mt-1 h-12 w-full opacity-80 transition-opacity group-hover:opacity-100">
                        {carregando ? (
                          <Skeleton className="h-12 w-full" />
                        ) : (
                          <Sparkline
                            data={(kpi as any).sparkline}
                            color="#22C55E"
                            height={56}
                          />
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-primary/5 pt-3">
                      <div className="flex items-center gap-2">
                        {!carregando && kpi.id === "comparacao" && varFaturamento != null && (
                          <span className={cn(
                            "flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded-md",
                            varFaturamento >= 0 ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
                          )}>
                            {varFaturamento >= 0 ? <ArrowUp className="mr-0.5 h-3 w-3" /> : <ArrowDown className="mr-0.5 h-3 w-3" />}
                            {Math.abs(varFaturamento).toFixed(1)}%
                          </span>
                        )}
                        {carregando ? (
                          <Skeleton className="h-4 w-24" />
                        ) : (
                          <p className="truncate text-[11px] font-bold text-slate-400 dark:text-muted-foreground/50">{kpi.sub}</p>
                        )}
                      </div>
                      {editando && (
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-6 w-6 hover:bg-primary/10 hover:text-primary"
                            onClick={(e) => { e.stopPropagation(); mover(index, -1); }}
                            aria-label="Mover para trás"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-6 w-6 hover:bg-primary/10 hover:text-primary"
                            onClick={(e) => { e.stopPropagation(); mover(index, 1); }}
                            aria-label="Mover para frente"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="space-y-4">
        <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Resumo do Período</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis
            .filter((k) => "mini" in k && !!k.mini)
            .map((kpi) => (
              <motion.div
                key={kpi.id}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className={cn(
                  "group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-[1px] transition-all hover:border-primary/20 dark:border-primary/5 dark:bg-[#06130D]/40 dark:border-white/5",
                  !editando && "cursor-pointer"
                )}
                onClick={() => {
                  if (editando) return;
                  
                  // Veículos em andamento (mini cards)
                  if (kpi.id === "veiculos" || kpi.id === "servicos_andamento") {
                    navigate({ to: "/ordens", search: { status: "em_servico" } });
                  } else if (kpi.id === "servicos_total") {
                    navigate({ to: "/ordens", search: { 
                      inicio: range?.start ? format(range.start, "yyyy-MM-dd") : undefined,
                      fim: range?.end ? format(range.end, "yyyy-MM-dd") : undefined
                    } });
                  } else if (kpi.id === "clientes") {
                    navigate({ to: "/clientes" });
                  }
                }}
              >
                <div className="h-full w-full rounded-[15px] bg-white transition-colors group-hover:bg-slate-50 dark:bg-[#06130D]/60 dark:backdrop-blur-md dark:group-hover:bg-[#0A1F15]/80">
                  <Card className="border-none bg-transparent shadow-none">
                    <CardContent className="flex items-center gap-3 p-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/5 text-primary transition-transform group-hover:scale-110">
                        <kpi.icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-1.5">
                          {carregando ? (
                            <>
                              <Skeleton className="h-5 w-10" />
                              <Skeleton className="h-3 w-16" />
                            </>
                          ) : (
                            <>
                              <span className="text-sm font-black text-slate-900 dark:text-white">{kpi.valor}</span>
                              <span className="truncate text-[10px] font-bold text-slate-400 dark:text-muted-foreground/40">{kpi.sub}</span>
                            </>
                          )}
                        </div>
                        {"variacao" in kpi && (
                          <span className="flex items-center text-[9px] font-bold text-primary">
                            <ArrowUp className="mr-0.5 h-2.5 w-2.5" />
                            {(kpi as any).variacao}%
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </motion.div>
            ))}
        </div>

      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        {podeFinanceiro && (
        <Card className="group border-slate-200 bg-white shadow-sm dark:border-primary/5 dark:bg-[#06130D]/40 dark:shadow-2xl dark:backdrop-blur-md dark:border-white/5 dark:bg-[#06130D] lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-6">
            <div>
              <CardTitle className="text-xl font-black tracking-tight">Faturamento</CardTitle>
              <CardDescription className="text-xs font-bold uppercase tracking-wider text-muted-foreground/40">Evolução financeira do período</CardDescription>
            </div>
          </CardHeader>

          <CardContent>
            <div className="h-[300px] w-full">
              {carregando ? (
                <Skeleton className="h-full w-full rounded-2xl" />
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={faturamentoMensal} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22C55E" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.5} />
                  <XAxis
                    dataKey="dia"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                    tickFormatter={(value) => `R$ ${value / 1000}k`}
                  />
                  <RechartsTooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length && payload[0]?.payload) {
                        return (
                          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-lg dark:border-primary/20 dark:bg-[#06130D]/90 dark:backdrop-blur-xl dark:ring-1 dark:ring-white/5">
                            <p className="mb-1 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-muted-foreground/60">{payload[0].payload.dia}</p>
                            <p className="text-sm font-black text-slate-900 dark:text-white">
                              {brl(Number(payload[0].value ?? 0))}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}

                  />
                  <Area
                    type="monotone"
                    dataKey="valor"
                    stroke="#22C55E"
                    strokeWidth={4}
                    fillOpacity={1}
                    fill="url(#chartGradient)"
                    animationDuration={1500}
                    dot={{ r: 0 }}
                    activeDot={{ r: 6, fill: "#22C55E", stroke: "#020B07", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        )}

        <Card className="group border-slate-200 bg-white shadow-sm dark:border-primary/5 dark:bg-[#06130D]/40 dark:shadow-2xl dark:backdrop-blur-md dark:border-white/5 dark:bg-[#06130D]">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-black tracking-tight text-slate-900 dark:text-white">Últimos serviços</CardTitle>
            <CardDescription className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-muted-foreground/40">Atividades recentes</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {carregando &&
              [0, 1, 2].map((i) => (
                <Skeleton key={`sk-ultimo-${i}`} className="h-[104px] w-full rounded-2xl" />
              ))}
            {!carregando && ultimos.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhum serviço no período selecionado.</p>
            )}
            {!carregando && ultimos.map((s) => (
              <motion.div 
                key={s.id} 
                whileHover={{ x: 4 }}
                className="group/item relative rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:bg-slate-50 dark:border-white/5 dark:bg-background/20 dark:hover:bg-background/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold tracking-tight text-slate-400 dark:text-muted-foreground">{s.data}</span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-sm",
                      s.situacaoPagamento === "pago" || s.situacaoPagamento === "cortesia" || s.situacaoPagamento === "garantia"
                        ? "bg-success/15 text-success"
                        : "bg-destructive/15 text-destructive"
                    )}
                  >
                    {s.situacaoPagamento === "pago" ? "Pago" : 
                     s.situacaoPagamento === "pago_parcialmente" ? "Parcial" :
                     s.situacaoPagamento === "cortesia" ? "Cortesia" :
                     s.situacaoPagamento === "garantia" ? "Garantia" : "Pendente"}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold leading-tight text-slate-900 group-hover/item:text-primary transition-colors dark:text-foreground">{s.descricao}</p>
                <div className="mt-1 flex items-center gap-2 text-[11px] font-medium text-slate-500/80 dark:text-muted-foreground/80">
                  <span>{s.tipo}</span>
                  {podeFinanceiro && (
                    <>
                      <span className="h-1 w-1 rounded-full bg-border" />
                      <span className="font-bold text-foreground/80">{brl(s.valor)}</span>
                    </>
                  )}
                </div>
              </motion.div>
            ))}
            <Link
              to="/ordens"
              className="inline-flex w-full items-center justify-center pt-2 text-[13px] font-bold text-primary transition-opacity hover:opacity-80"
            >
              Ver todos os registros →
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card className="group border-slate-200 bg-white shadow-sm dark:border-primary/5 dark:bg-[#06130D]/40 dark:shadow-2xl dark:backdrop-blur-md dark:border-white/5 dark:bg-[#06130D]">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-black tracking-tight text-slate-900 dark:text-white">{cfgItem.rotuloPlural} em atendimento</CardTitle>
          <CardDescription className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-muted-foreground/40">Status operacional em tempo real</CardDescription>
        </CardHeader>
        {carregando ? (
          <CardContent className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={`sk-atend-${i}`} className="h-[74px] w-full rounded-2xl" />
            ))}
          </CardContent>
        ) : emAndamento.length === 0 ? (
          <CardContent className="flex min-h-[160px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/60 bg-muted/10 py-10 text-center dark:bg-background/30">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/50">
              <Car className="h-6 w-6 text-muted-foreground/40" />
            </div>
            <p className="text-sm font-semibold text-muted-foreground/60">
              Nenhum registro em atendimento
            </p>
          </CardContent>
        ) : (
          <CardContent className="space-y-3">
            {emAndamento.slice(0, 10).map((l) => (
              <motion.div
                key={l.id}
                whileHover={{ x: 4 }}
                className="group/item flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:bg-slate-50 dark:border-white/5 dark:bg-card/40 dark:hover:bg-card/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 group-hover/item:text-primary transition-colors dark:text-foreground">{l.descricao}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-500/80 dark:text-muted-foreground/80">
                    {[l.veiculo, l.placa].filter(Boolean).join(" · ") || "Sem item vinculado"}
                  </p>
                </div>
                <span className="shrink-0 text-[10px] font-bold tracking-tight text-muted-foreground/60">
                  {format(parseISODate(l.data) ?? new Date(), "dd/MM")}
                </span>
              </motion.div>
            ))}
          </CardContent>
        )}
      </Card>
    </motion.div>
  );
}
