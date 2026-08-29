import { getHojeLocal, invalidarLancamentos } from "@/lib/dashboard-cache";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { lerPlaca } from "@/lib/placa.functions";
import { useAcesso } from "@/hooks/use-acesso";
import {
  completarItens,
  completarOS,
  origemOS,
  origemOSItens,
} from "@/lib/os-consulta";
import { configSegmento, COMBUSTIVEIS, TIPOS_VEICULO, UFS, normalizarOpcao } from "@/lib/segmento-item";

import type { DateRange } from "react-day-picker";
import {
  format,
  isWithinInterval,
  startOfDay,
  endOfDay,
  isValid,
  parse,
  subDays,
  startOfMonth,
  endOfMonth,
  subMonths,
} from "date-fns";
import { ptBR } from "date-fns/locale";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, AlertCircle, Plus, Search, Wallet, Wrench, CalendarDays, Trash2, Loader2, ScanLine, Pencil, X, Printer, MessageCircle, ThumbsUp, ThumbsDown, Link2, Copy, Ban, TrendingUp, TrendingDown, LayoutList, ChevronLeft, ChevronRight, ChevronDown, CreditCard, Calendar as CalendarIcon, Palette, Fuel, Tag, MapPin, User, Camera, Info, ArrowRight, CarFront, Car, Package, ScanBarcode } from "lucide-react";
import { Sparkline } from "@/components/dashboard/sparkline";


import { ClienteDialog, type ClienteBasico } from "@/components/cliente-dialog";
import { numeroOS } from "@/components/historico-cliente";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { OsDocumento, type DadosDocumento, type TipoDocumento } from "@/components/os-documento";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { FORMAS_PAGAMENTO } from "@/lib/despesas";
import {
  OS_STATUS,
  OS_STATUS_SELECIONAVEIS,
  STATUS_ORCAMENTO,
  STATUS_ABERTOS,
  STATUS_PADRAO,

  
} from "@/lib/os-status";
import { MENSAGENS, linkWhatsapp, mensagemOS } from "@/lib/os-mensagens";
import { enviarEmailOS } from "@/lib/email.functions";
import { OsAnexos } from "@/components/os-anexos";
import { useProdutos, qtdFmt, normalizarCodigo } from "@/lib/estoque";
import { CodigoBarrasScanner } from "@/components/codigo-barras-scanner";
import { reconciliarEstoqueOS } from "@/lib/estoque.functions";

import { Button } from "@/components/ui/button";
import { useExpandScroll } from "@/hooks/use-expand-scroll";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useServicosCatalogo } from "@/lib/servicos-catalogo";
import { brl, cn, mascaraMoeda, moedaParaCampo, parseMoeda } from "@/lib/utils";



export const Route = createFileRoute("/ordens")({
  validateSearch: (search: Record<string, unknown>): { status?: string | undefined; busca?: string | undefined; pago?: string | undefined; inicio?: string | undefined; fim?: string | undefined; novo?: string | undefined } => {
    return {
      status: typeof search["status"] === 'string' ? search["status"] : undefined,
      busca: typeof search["busca"] === 'string' ? search["busca"] : undefined,
      pago: typeof search["pago"] === 'string' ? search["pago"] : undefined,
      inicio: typeof search["inicio"] === 'string' ? search["inicio"] : undefined,
      fim: typeof search["fim"] === 'string' ? search["fim"] : undefined,
      novo: typeof search["novo"] === 'string' ? search["novo"] : undefined,
    }
  },

  head: () => ({
    meta: [
      { title: "Serviços realizados | Gestor Pro" },
      {
        name: "description",
        content:
          "Controle dos serviços realizados, com valores recebidos e pendentes.",
      },
      { property: "og:title", content: "Serviços realizados | Gestor Pro" },
      {
        property: "og:description",
        content: "Lançamentos por data, valores de serviço, scanner e status de pagamento.",
      },
    ],
  }),
  component: ServicosPage,
});

type Filtro = "todos" | "pagos" | "pendentes";

function parseDiaMes(value: string, ano: number): Date | null {
  const [dia, mes] = value.split("/");
  if (!dia || !mes || dia === "00") return null;
  const date = parse(`${dia}/${mes}/${ano}`, "dd/MM/yyyy", new Date());
  return isValid(date) ? date : null;
}

type Item = {
  id: string;
  data: string;
  criadoEm: string;
  descricao: string;
  tipo: "Serviço" | "Scanner" | "Peça" | "Custo";
  valor: number;
  situacao_pagamento: string;
  dbId?: string;
  numero?: number | null;
  veiculo?: string;
  placa?: string;
  cliente?: string;
  servico?: string;
  usouScanner?: boolean;
  valorScanner?: number;
  date?: Date | null;
  status?: string;
  responsavel?: string;
};


type LancamentoRow = {
  id: string;
  organization_id: string;
  numero: number | null;
  data: string;
  created_at: string;
  descricao: string;
  valor: number;
  pago: boolean;
  situacao_pagamento: string;
  valor_recebido: number | null;
  data_prevista_pagamento: string | null;
  veiculo: string | null;
  placa: string | null;
  servico: string | null;
  usou_scanner: boolean;
  valor_scanner: number;
  observacoes: string | null;
  veiculo_id?: string | null;
  cliente_id?: string | null;
  desconto?: number | null;
  status: string;
  aprovacao_status?: string | null;
  aprovacao_em?: string | null;
  aprovacao_motivo?: string | null;
  token_publico?: string | null;
  link_ativo?: boolean | null;
  forma_pagamento?: string | null;
  responsavel_id?: string | null;
};



type ItemForm = {
  key: string;
  servico_id: string | null;
  nome: string;
  valor: string;
  tipo: "servico" | "peca";
  custo: string;
  quantidade: string;
  produto_id: string | null;
  salvarNoCatalogo: boolean;
};

const novoItem = (): ItemForm => ({
  key: Math.random().toString(36).slice(2),
  servico_id: null,
  nome: "",
  valor: "",
  tipo: "servico",
  custo: "",
  quantidade: "1",
  produto_id: null,
  salvarNoCatalogo: false,
});

const chaveServico = (nome: string) => nome.trim().toLowerCase().replace(/\s+/g, " ");


const SITUACOES_PAGAMENTO = [
  { value: "pago", label: "Pago" },
  { value: "pendente", label: "Pendente" },
  { value: "pago_parcialmente", label: "Pago parcialmente" },
  { value: "a_prazo", label: "A prazo" },
  { value: "garantia", label: "Garantia" },
  { value: "cortesia", label: "Cortesia" },
];

const formVazio = {
  data: getHojeLocal(),
  veiculo: "",
  placa: "",
  marca: "",
  modelo: "",
  ano: "",
  cor: "",
  combustivel: "",
  categoria: "",
  uf: "",
  cliente: "",
  servico: "",
  valor: "",
  usouScanner: false,
  valorScanner: "",
  observacoes: "",
  situacaoPagamento: "pago" as string,
  valorRecebido: "" as string,
  dataPrevistaPagamento: "" as string,
  
  status: STATUS_PADRAO as string,
  formaPagamento: "" as string,
  responsavelId: "" as string,
};

const num = (v: string) => Number(String(v).replace(",", ".")) || 0;

const normalizarPlaca = (v: string) =>
  v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);

function ServicosPage() {
  const search = Route.useSearch();
  
  const [periodo, setPeriodo] = useState<DateRange | undefined>(() => {
    if (search.inicio) {
      try {
        const from = new Date(search.inicio + "T12:00:00");
        const to = search.fim ? new Date(search.fim + "T12:00:00") : from;
        if (isValid(from) && isValid(to)) {
          return { from, to };
        }
      } catch (e) {
        console.error("Erro ao processar datas da URL", e);
      }
    }
    return {
      from: startOfMonth(new Date()),
      to: new Date(),
    };
  });
  const [calendarioAberto, setCalendarioAberto] = useState(false);
  const [rascunho, setRascunho] = useState<DateRange | undefined>(undefined);
  const [campoData, setCampoData] = useState<"inicio" | "fim">("inicio");
  const hoje = useMemo(() => new Date(), []);

  // A Agenda abre a OS vinculada por /ordens?busca=<numero>
  const [busca, setBusca] = useState(search.busca ?? "");

  const [filtro, setFiltro] = useState<Filtro>(() => {
    if (search.pago === "sim") return "pagos";
    if (search.pago === "nao") return "pendentes";
    return "todos";
  });
  const [aberto, setAberto] = useState(false);
  const [etapa, setEtapa] = useState<1 | 2>(1);
  const [maisInfoAberto, setMaisInfoAberto] = useState(false);
  const [maisOpcoesAberto, setMaisOpcoesAberto] = useState(false);
  const [itemAberto, setItemAberto] = useState<string | null>(null);
  const maisInfoRef = useExpandScroll<HTMLDivElement>(maisInfoAberto);
  const maisOpcoesRef = useExpandScroll<HTMLDivElement>(maisOpcoesAberto);
  const itemAbertoRef = useExpandScroll<HTMLDivElement>(itemAberto);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [buscandoPlaca, setBuscandoPlaca] = useState(false);
  const [lendoPlaca, setLendoPlaca] = useState(false);
  const inputFoto = useRef<HTMLInputElement>(null);
  const lerPlacaFn = useServerFn(lerPlaca);
  const [form, setForm] = useState(() => ({ ...formVazio, data: getHojeLocal() }));
  const [veiculoId, setVeiculoId] = useState<string | null>(null);
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [clienteDialogAberto, setClienteDialogAberto] = useState(false);
  const [itens, setItens] = useState<ItemForm[]>([]);

  const [filtroStatus, setFiltroStatus] = useState<string>(
    search.status === "orcamento" || search.status === "abertos" ? search.status : "todos",
  );

  // URL -> estado: re-aplica o filtro sempre que ?status= mudar (ex.: clicar de novo no atalho do menu)
  useEffect(() => {
    setFiltroStatus(
      search.status === "orcamento" || search.status === "abertos" ? search.status : "todos",
    );
  }, [search.status]);
  const [documento, setDocumento] = useState<
    { tipo: TipoDocumento; dados: DadosDocumento } | null
  >(null);
  const [recusando, setRecusando] = useState<{ id: string; numero: string } | null>(null);
  const [motivoRecusa, setMotivoRecusa] = useState("");

  const { data: catalogo = [] } = useServicosCatalogo();
  const { data: produtosEstoque = [] } = useProdutos(true);
  const [itemScanner, setItemScanner] = useState<string | null>(null);
  const reconciliar = useServerFn(reconciliarEstoqueOS);
  const { contexto, temRecurso, pode, isSuperAdmin } = useAcesso();
  const podeFinanceiro = pode("financeiro.ver");
  // Sem "financeiro.ver" os valores não são lidos do banco; não exibimos zeros falsos.
  const money = (v: number) => (podeFinanceiro ? brl(v) : "—");
  const temEquipe = temRecurso("equipe");
  const temEstoque = temRecurso("estoque");
  const temAnexos = temRecurso("anexos_os");
  const temPortal = temRecurso("portal_cliente");
  const temPlaca = temRecurso("leitura_placa");
  const cfg = configSegmento(contexto?.organizacao_segmento ?? null);
  const nomeEmpresa = contexto?.organizacao_nome ?? "Nossa oficina";

  type FuncionarioOpcao = {
    id: string;
    nome: string;
    funcao: string | null;
    ativo: boolean;
  };

  const { data: equipe = [] } = useQuery({
    queryKey: ["funcionarios"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("funcionarios")
        .select("id, nome, funcao, telefone, email, ativo, user_id, created_at")
        .order("nome");
      if (error) throw error;
      return (data ?? []) as unknown as FuncionarioOpcao[];
    },
  });

  const nomesEquipe = useMemo(
    () => new Map(equipe.map((f) => [f.id, f.nome])),
    [equipe],
  );

  /** Inativos não podem ser escolhidos, exceto quando já são o responsável da OS editada. */
  const equipeSelecionavel = useMemo(
    () => equipe.filter((f) => f.ativo || f.id === form.responsavelId),
    [equipe, form.responsavelId],
  );

  function abrirNovo() {
    setForm({ ...formVazio, data: getHojeLocal() });
    setItens([]);
    setVeiculoId(null);
    setClienteId(null);

    setEditandoId(null);
    setEtapa(1);
    setAberto(true);
  }

  const navigate = useNavigate();

  // Estado -> URL: ao trocar o seletor, atualiza/remove ?status= mantendo os demais parâmetros
  const mudarFiltroStatus = (v: string) => {
    setFiltroStatus(v);
    void navigate({
      to: "/ordens",
      search: (prev: Record<string, unknown>) => ({
        ...prev,
        status: v === "todos" ? undefined : v,
      }),
      replace: true,
    });
  };

  /** Abertura direta do modal vinda do Dashboard: /ordens?novo=1 */
  useEffect(() => {
    if (search.novo) {
      abrirNovo();
      void navigate({
        to: "/ordens",
        search: (prev: Record<string, unknown>) => ({ ...prev, novo: undefined }),
        replace: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.novo]);




  async function abrirEdicao(l: LancamentoRow) {
    setForm({
      ...formVazio,
      data: l.data,
      veiculo: l.veiculo ?? "",
      placa: l.placa ?? "",
      servico: l.servico ?? "",
      valor: l.valor != null ? moedaParaCampo(l.valor) : "",
      usouScanner: Boolean(l.usou_scanner),
      valorScanner: l.valor_scanner ? moedaParaCampo(l.valor_scanner) : "",
      observacoes: l.observacoes ?? "",
      situacaoPagamento: l.situacao_pagamento || "pendente",
      valorRecebido: l.valor_recebido != null ? moedaParaCampo(l.valor_recebido) : "",
      dataPrevistaPagamento: l.data_prevista_pagamento ?? "",
      status: l.status ?? STATUS_PADRAO,
      formaPagamento: l.forma_pagamento ?? "",
      responsavelId: l.responsavel_id ?? "",
    });
    setItens([
      {
        key: "atual",
        servico_id: null,
        nome: l.servico ?? "",
        valor: l.valor != null ? moedaParaCampo(l.valor) : "",
        tipo: "servico",
        custo: "",
        quantidade: "1",
        produto_id: null,
        salvarNoCatalogo: false,
      },
    ]);
    setEditandoId(l.id);
    setVeiculoId(l.veiculo_id ?? null);
    setClienteId(l.cliente_id ?? null);

    setEtapa(1);
    setAberto(true);
    void preencherPorPlaca(l.placa ?? "", false);


    const { data: linhas } = await (supabase as any)
      .from(origemOSItens(podeFinanceiro))
      .select(
        podeFinanceiro
          ? "id, servico_id, nome, valor, tipo, custo_unitario, quantidade, produto_id"
          : "id, servico_id, nome, tipo, quantidade, produto_id",
      )
      .eq("lancamento_id", l.id)
      .order("created_at");
    if (linhas && linhas.length) {
      setItens(
        completarItens(linhas as any[]).map((i: any) => ({
          key: i.id,
          servico_id: i.servico_id,
          nome: i.nome,
          valor: moedaParaCampo(i.valor),
          tipo: (i.tipo === "peca" ? "peca" : "servico") as ItemForm["tipo"],
          custo: Number(i.custo_unitario) ? moedaParaCampo(i.custo_unitario) : "",
          quantidade: String(i.quantidade ?? 1),
          produto_id: i.produto_id ?? null,
          salvarNoCatalogo: false,
        })),
      );
    }

  }

  async function preencherPorPlaca(placaBruta: string, avisar = true) {
    const placa = normalizarPlaca(placaBruta);
    if (placa.length < 7) return;
    setBuscandoPlaca(true);
    const { data: v } = await supabase
      .from("veiculos")
      .select("*")
      .eq("placa", placa)
      .maybeSingle();
    setBuscandoPlaca(false);
    if (!v) {
      if (avisar) toast.info("Item não cadastrado. Preencha os dados abaixo.");
      return;
    }
    setVeiculoId(v.id);
    setForm((f) => ({
      ...f,

      placa,
      marca: v.marca ?? "",
      modelo: v.modelo ?? "",
      ano: v.ano ? String(v.ano) : "",
      cor: v.cor ?? "",
      combustivel: normalizarOpcao("combustivel", v.combustivel ?? ""),
      categoria: normalizarOpcao("categoria", v.categoria ?? ""),
      uf: normalizarOpcao("uf", v.uf ?? ""),
      cliente: v.cliente ?? "",
      veiculo: f.veiculo || v.modelo || v.marca || "",
    }));
    if (avisar) toast.success("Dados do veículo preenchidos");
  }


  const valorServico = itens.reduce((s, i) => s + parseMoeda(i.valor), 0);
  const valorMaoObra = itens
    .filter((i) => i.tipo !== "peca")
    .reduce((s, i) => s + parseMoeda(i.valor), 0);
  const valorPecas = itens
    .filter((i) => i.tipo === "peca")
    .reduce((s, i) => s + parseMoeda(i.valor), 0);
  const custoPecas = itens
    .filter((i) => i.tipo === "peca")
    .reduce((s, i) => s + parseMoeda(i.custo), 0);
  const valorScanner = form.usouScanner ? parseMoeda(form.valorScanner) : 0;
  const totalLancamento = valorServico + valorScanner;
  const lucroEstimado = totalLancamento - custoPecas;

  async function aoEscolherFoto(file: File) {
    setLendoPlaca(true);
    try {
      const imagem = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Falha ao ler a imagem"));
        reader.readAsDataURL(file);
      });

      const resultado = await lerPlacaFn({ data: { imagem } });
      if (!resultado.ok || !resultado.dados) {
        toast.error(resultado.erro ?? "Não foi possível ler a placa");
        return;
      }
      const d = resultado.dados;
      const placa = normalizarPlaca(d.placa);

      setForm((f) => ({
        ...f,
        placa,
        marca: f.marca || d.marca,
        modelo: f.modelo || d.modelo,
        ano: f.ano || d.ano,
        cor: f.cor || d.cor,
        combustivel: f.combustivel || normalizarOpcao("combustivel", d.combustivel ?? ""),
        categoria: f.categoria || normalizarOpcao("categoria", d.categoria ?? ""),
        uf: f.uf || normalizarOpcao("uf", d.uf ?? ""),
        veiculo: f.veiculo || d.modelo || d.marca || "",
      }));
      toast.success(`Placa lida: ${placa}`);
      await preencherPorPlaca(placa, false);

    } catch (e) {
      console.error(e);
      toast.error("Não foi possível ler a placa");
    } finally {
      setLendoPlaca(false);
      if (inputFoto.current) inputFoto.current.value = "";
    }
  }



  const queryClient = useQueryClient();
  const range = useMemo(() => {
    if (periodo?.from) {
      return { start: startOfDay(periodo.from), end: endOfDay(periodo.to ?? periodo.from) };
    }
    return undefined;
  }, [periodo]);


  const orgId = (contexto as any)?.organization_id as string | null | undefined;
  const origemConsultada = origemOS(podeFinanceiro);

  const {
    data: resultadoLancamentos,
    error: erroLancamentos,
    isError: falhouLancamentos,
    isFetching: buscandoLancamentos,
    isSuccess: carregouLancamentos,
    dataUpdatedAt: lancamentosAtualizadosEm,
    refetch: atualizarDiagnostico,
  } = useQuery({
    enabled: !!orgId,
    queryKey: ["lancamentos", podeFinanceiro, orgId],
    queryFn: async () => {
      const { data, error, count } = await (supabase as any)
        .from(origemConsultada)
        .select("*", { count: "exact" })
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false })
        .order("numero", { ascending: false });
      if (error) throw error;
      const respostaBruta = (data ?? []) as LancamentoRow[];
      const registros = completarOS(respostaBruta as any[]) as unknown as LancamentoRow[];
      const recorteSeguro = respostaBruta
        .filter((linha) => linha.created_at >= "2026-08-25" && linha.created_at < "2026-08-29")
        .map(({ id, numero, data: dataOS, created_at, organization_id, status }) => ({
          id,
          numero,
          data: dataOS,
          created_at,
          organization_id,
          status,
        }));
      const diagnostico = {
        organization_id: orgId,
        fonte: origemConsultada,
        total_exato: count ?? respostaBruta.length,
        linhas_recebidas: respostaBruta.length,
        primeira_os: recorteSeguro.length ? recorteSeguro[0] : null,
        primeira_resposta: respostaBruta[0]
          ? { id: respostaBruta[0].id, numero: respostaBruta[0].numero, created_at: respostaBruta[0].created_at }
          : null,
        ultima_resposta: respostaBruta.at(-1)
          ? { id: respostaBruta.at(-1)?.id, numero: respostaBruta.at(-1)?.numero, created_at: respostaBruta.at(-1)?.created_at }
          : null,
        os_25_a_28: recorteSeguro,
        filtros_backend: ["organization_id"],
      };
      console.log("[Diagnóstico OS] resposta bruta segura", diagnostico);
      return {
        registros,
        totalExato: count ?? registros.length,
        totalBruto: respostaBruta.length,
        recorteSeguro,
      };
    },
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const lancamentos = resultadoLancamentos?.registros ?? [];
  const totalRegistros = resultadoLancamentos?.totalExato ?? 0;

  const { data: clientes = [], refetch: recarregarClientes } = useQuery({
    enabled: !!orgId,
    queryKey: ["clientes", orgId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select("id, nome, telefone, email, cidade, observacoes, ativo")
        .eq("organization_id", orgId!)
        .order("nome", { ascending: true });
      if (error) throw error;
      return (data ?? []) as (ClienteBasico & { ativo: boolean })[];
    },
  });


  const nomesClientes = useMemo(
    () => new Map(clientes.map((c) => [c.id, c.nome])),
    [clientes],
  );


  const criar = useMutation({
    mutationFn: async () => {
      const placa = normalizarPlaca(form.placa);
      const descricao =
        [form.veiculo.trim(), form.servico].filter(Boolean).join(" - ") || "Lançamento";

      const dadosItem = {
        placa: placa || null,
        tipo_item: cfg.tipoPadrao,
        nome_item: form.veiculo.trim() || null,
        marca: form.marca.trim() || null,
        modelo: form.modelo.trim() || form.veiculo.trim() || null,
        ano: form.ano ? Number(form.ano) || null : null,
        cor: form.cor.trim() || null,
        combustivel: form.combustivel.trim() || null,
        categoria: form.categoria.trim() || null,
        uf: form.uf.trim().toUpperCase() || null,
        cliente: form.cliente.trim() || null,
      };

      let itemId = veiculoId;

      if (!itemId && placa.length === 7) {
        const { data: existente } = await supabase
          .from("veiculos")
          .select("id")
          .eq("placa", placa)
          .maybeSingle();
        itemId = existente?.id ?? null;
      }

      if (itemId) {
        await supabase.from("veiculos").update(dadosItem).eq("id", itemId);
      } else if (placa.length === 7 || form.veiculo.trim() || form.modelo.trim()) {
        const { data: novoItemCadastro } = await supabase
          .from("veiculos")
          .insert(dadosItem)
          .select("id")
          .single();
        itemId = novoItemCadastro?.id ?? null;
      }

      let clienteIdFinal: string | null = clienteId;
      if (itemId) {
        if (clienteIdFinal) {
          await supabase.from("veiculos").update({ cliente_id: clienteIdFinal }).eq("id", itemId);
        } else {
          const { data: itemAtual } = await supabase
            .from("veiculos")
            .select("cliente_id")
            .eq("id", itemId)
            .maybeSingle();
          clienteIdFinal = itemAtual?.cliente_id ?? null;
        }
      }


      const usados = itens.filter((i) => i.nome.trim());

      // Salva no catálogo da oficina os serviços digitados que o usuário marcou
      let criouServicoCatalogo = false;
      for (const item of usados) {
        if (item.servico_id || !item.salvarNoCatalogo) continue;
        const nome = item.nome.trim();
        const existente = catalogo.find((s) => chaveServico(s.nome) === chaveServico(nome));
        if (existente) {
          item.servico_id = existente.id;
          continue;
        }
        const { data: criado, error: erroCatalogo } = await supabase
          .from("servicos_catalogo")
          .insert({ nome, valor_padrao: parseMoeda(item.valor) })
          .select("id")
          .single();
        if (erroCatalogo) throw erroCatalogo;
        item.servico_id = criado?.id ?? null;
        criouServicoCatalogo = true;
      }
      if (criouServicoCatalogo) {
        queryClient.invalidateQueries({ queryKey: ["servicos-catalogo"] });
      }

      const situacao = form.situacaoPagamento;
      const pagoBoolean = situacao === "pago" || situacao === "cortesia" || situacao === "garantia";
      const vRecebido = situacao === "pago_parcialmente" ? parseMoeda(form.valorRecebido) : (situacao === "pago" ? totalLancamento : 0);

      const dataLancamento = form.data || getHojeLocal();
      const payload: any = {
        // A coluna é DATE: envie somente yyyy-MM-dd, nunca Date/toISOString().
        data: dataLancamento,
        descricao,
        veiculo: form.veiculo.trim() || form.modelo.trim() || null,
        placa: placa || null,
        veiculo_id: itemId,
        cliente_id: clienteIdFinal,
        servico: usados.map((i) => i.nome.trim()).join(" + ") || null,
        valor: valorServico,
        usou_scanner: form.usouScanner,
        valor_scanner: valorScanner,
        observacoes: form.observacoes.trim() || null,
        pago: pagoBoolean,
        situacao_pagamento: situacao,
        valor_recebido: vRecebido,
        data_prevista_pagamento: situacao === "a_prazo" ? form.dataPrevistaPagamento || null : null,
        status: form.status,
        forma_pagamento: form.formaPagamento || null,
        responsavel_id: form.responsavelId || null,
      };


      let lancamentoId = editandoId;
      if (editandoId) {
        const { error } = await supabase.from("lancamentos").update(payload).eq("id", editandoId);
        if (error) throw error;
      } else {
        // Id gerado no cliente: sem "returning", a criação funciona também para
        // papéis sem permissão de leitura financeira.
        const novoId = crypto.randomUUID();
        const { error } = await supabase
          .from("lancamentos")
          .insert({ ...payload, id: novoId });
        if (error) throw error;
        lancamentoId = novoId;
      }

      if (lancamentoId) {
        await supabase.from("lancamento_itens").delete().eq("lancamento_id", lancamentoId);
        if (usados.length) {
          const { error } = await supabase.from("lancamento_itens").insert(
            usados.map((i) => ({
              lancamento_id: lancamentoId as string,
              servico_id: i.servico_id,
              nome: i.nome.trim(),
              valor: parseMoeda(i.valor),
              tipo: i.tipo,
              custo_unitario: i.tipo === "peca" ? parseMoeda(i.custo) : 0,
              quantidade: Math.max(1, Math.round(num(i.quantidade) || 1)),
              produto_id: i.tipo === "peca" ? i.produto_id : null,
            })),
          );
          if (error) throw error;
        }
        await reconciliar({ data: { lancamentoId: lancamentoId as string } });
      }
    },
    onSuccess: () => {
      toast.success(editandoId ? "Lançamento atualizado" : "Lançamento salvo");
      setAberto(false);
      setEditandoId(null);
      setEtapa(1);
      setForm({ ...formVazio, data: getHojeLocal() });
      setItens([]);
      invalidarLancamentos(queryClient);
      queryClient.invalidateQueries({ queryKey: ["veiculos"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });


  const remover = useMutation({
    mutationFn: async (id: string) => {
      await reconciliar({ data: { lancamentoId: id, forcarZero: true } });
      const { error } = await supabase.from("lancamentos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Lançamento excluído");
      invalidarLancamentos(queryClient);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const mudarStatus = useMutation({
    mutationFn: async ({
      id,
      status,
      aprovacao,
      motivo,
    }: {
      id: string;
      status: string;
      aprovacao?: "aprovado" | "recusado";
      motivo?: string | null;
    }) => {
      const payload = {
        status,
        ...(aprovacao
          ? {
              aprovacao_status: aprovacao,
              aprovacao_em: new Date().toISOString(),
              aprovacao_motivo: motivo ?? null,
            }
          : {}),
      };
      const { data: anterior } = await (supabase as any)
        .from(origemOS(podeFinanceiro))
        .select("status")
        .eq("id", id)
        .single();
      const { error } = await supabase.from("lancamentos").update(payload).eq("id", id);
      if (error) throw error;
      try {
        await reconciliar({ data: { lancamentoId: id } });
      } catch (e) {
        if (anterior?.status) {
          await supabase.from("lancamentos").update({ status: anterior.status }).eq("id", id);
        }
        throw e;
      }
    },
    onSuccess: () => {
      toast.success("Status atualizado");
      invalidarLancamentos(queryClient);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const alterarLink = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const payload = ativo
        ? { link_ativo: true, token_publico: crypto.randomUUID() }
        : { link_ativo: false };
      const { error } = await supabase.from("lancamentos").update(payload).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.ativo ? "Novo link gerado" : "Link desativado");
      invalidarLancamentos(queryClient);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const dadosCliente = useMemo(
    () => new Map(clientes.map((c) => [c.id, c])),
    [clientes],
  );

  async function abrirDocumento(item: Item, tipo: TipoDocumento) {
    const row = lancamentos.find((l) => l.id === item.dbId);
    if (!row) return;
    const cliente = row.cliente_id ? dadosCliente.get(row.cliente_id) : null;
    const { data: linhas } = await (supabase as any)
      .from(origemOSItens(podeFinanceiro))
      .select(podeFinanceiro ? "nome, valor, quantidade, tipo" : "nome, quantidade, tipo")
      .eq("lancamento_id", row.id)
      .order("created_at");

    const listaItens = (linhas ?? []).length
      ? completarItens((linhas ?? []) as any[]).map((i: any) => ({
          nome: i.nome,
          tipo: String(i.tipo ?? "servico"),
          quantidade: Number(i.quantidade ?? 1),
          valor: Number(i.valor),
        }))
      : [
          {
            nome: row.servico ?? row.descricao,
            tipo: "servico",
            quantidade: 1,
            valor: Number(row.valor),
          },
        ];

    setDocumento({
      tipo,
      dados: {
        empresa: nomeEmpresa,
        numero: numeroOS(row.numero),
        data: format(new Date(`${row.data}T00:00:00`), "dd/MM/yyyy"),
        status: row.status,
        cliente: cliente?.nome ?? null,
        telefone: cliente?.telefone ?? null,
        item: row.veiculo ?? null,
        rotuloItem: cfg.rotulo,
        placa: cfg.usaPlaca ? (row.placa ?? null) : null,
        observacoes: row.observacoes ?? null,
        itens: listaItens,
        scanner: Number(row.valor_scanner ?? 0),
        desconto: Number(row.desconto ?? 0),
        total: Number(row.valor) + Number(row.valor_scanner ?? 0),
        situacao_pagamento: row.situacao_pagamento,
      },
    });
  }

  function linkAcompanhamento(row: LancamentoRow) {
    if (!row.token_publico || row.link_ativo === false) return null;
    if (typeof window === "undefined") return null;
    return `${window.location.origin}/acompanhar/${row.token_publico}`;
  }

  async function copiarLink(item: Item) {
    const row = lancamentos.find((l) => l.id === item.dbId);
    const url = row ? linkAcompanhamento(row) : null;
    if (!url) {
      toast.error("Esta OS está sem link ativo.");
      return;
    }
    await navigator.clipboard.writeText(url);
    toast.success("Link copiado");
  }

  function abrirWhatsapp(item: Item, tipo: Parameters<typeof mensagemOS>[0]) {
    const row = lancamentos.find((l) => l.id === item.dbId);
    if (!row) return;
    
    // Buscar templates personalizados
    (supabase as any)
      .from("message_templates")
      .select("template")
      .eq("tipo", `os_${tipo}`)
      .single()
      .then(({ data }: any) => {
        const cliente = row.cliente_id ? dadosCliente.get(row.cliente_id) : null;
        const texto = mensagemOS(tipo, {
          link: linkAcompanhamento(row),
          empresa: nomeEmpresa,
          numero: numeroOS(row.numero),
          cliente: cliente?.nome ?? null,
          item: row.veiculo ?? null,
          placa: row.placa ?? null,
          total: Number(row.valor) + Number(row.valor_scanner ?? 0),
        }, data?.template);
        window.open(linkWhatsapp(cliente?.telefone ?? null, texto), "_blank");
      });
  }

  async function enviarEmailCliente(item: Item, tipo: "criada" | "concluida") {
    if (!item.dbId) return;
    const row = lancamentos.find((l) => l.id === item.dbId);
    const cliente = row?.cliente_id ? dadosCliente.get(row.cliente_id) : null;
    if (!cliente?.email) {
      toast.error("Este cliente não tem e-mail cadastrado.");
      return;
    }
    try {
      const r = await enviarEmailOS({
        data: {
          lancamento_id: item.dbId,
          tipo,
          base_url: typeof window === "undefined" ? undefined : window.location.origin,
        },
      });
      if (r.enviado) toast.success(`E-mail enviado para ${cliente.email}`);
      else toast.error("Não foi possível enviar o e-mail agora.");
    } catch {
      toast.error("Não foi possível enviar o e-mail agora.");
    }
  }




  const dados = useMemo<Item[]>(() => {
    const doBanco: Item[] = lancamentos.map((l) => {
      const [ano, m, d] = l.data.split("-");
      const scanner = Number(l.valor_scanner ?? 0);
      return {
        id: `db-${l.id}`,
        dbId: l.id,
        numero: l.numero ?? null,
        data: `${d}/${m}`,
        criadoEm: l.created_at,
        date: parseDiaMes(`${d}/${m}`, Number(ano)),
        descricao: l.descricao,
        veiculo: l.veiculo ?? "",
        placa: l.placa ?? "",
        cliente: l.cliente_id ? (nomesClientes.get(l.cliente_id) ?? "") : "",
        servico: l.servico ?? "",
        usouScanner: Boolean(l.usou_scanner),
        valorScanner: scanner,
        tipo: "Serviço" as Item["tipo"],
        valor: Number(l.valor) + scanner,
        situacao_pagamento: l.situacao_pagamento,
        status: l.status,
        responsavel: l.responsavel_id ? (nomesEquipe.get(l.responsavel_id) ?? "") : "",
      };
    });


    const todos = doBanco
      .sort((a, b) => {
        const porCriacao = new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime();
        if (porCriacao !== 0) return porCriacao;
        return (b.numero ?? 0) - (a.numero ?? 0);
      })
      .filter((i) => {
        if (filtro === "pagos") return i.situacao_pagamento === "pago" || i.situacao_pagamento === "cortesia" || i.situacao_pagamento === "garantia";
        if (filtro === "pendentes") return !(i.situacao_pagamento === "pago" || i.situacao_pagamento === "cortesia" || i.situacao_pagamento === "garantia");
        return true;
      });

    if (!range) return todos;
    return todos.filter((i) => (i.date ? isWithinInterval(i.date, range) : false));
  }, [filtro, lancamentos, range, nomesClientes, nomesEquipe]);


  const total = dados.reduce((s, i) => s + i.valor, 0);
  const recebido = dados.filter((i) => i.situacao_pagamento === "pago" || i.situacao_pagamento === "cortesia" || i.situacao_pagamento === "garantia").reduce((s, i) => s + i.valor, 0);
  const pendente = total - recebido;

  // Cálculos para variações e sparklines
  const dadosPassados = useMemo(() => {
    if (!range) return [];
    const duracao = range.end.getTime() - range.start.getTime();
    const fimPassado = new Date(range.start.getTime() - 1);
    const inicioPassado = new Date(fimPassado.getTime() - duracao);
    const faixaPassada = { start: inicioPassado, end: fimPassado };

    return lancamentos
      .map((l) => {
        const [ano, m, d] = l.data.split("-");
        const scanner = Number(l.valor_scanner ?? 0);
        return {
          valor: Number(l.valor) + scanner,
          situacao_pagamento: l.situacao_pagamento,
          date: parseDiaMes(`${d}/${m}`, Number(ano)),
        };
      })
      .filter((i) => (i.date ? isWithinInterval(i.date, faixaPassada) : false));
  }, [lancamentos, range]);

  const totalPassado = dadosPassados.reduce((s, i) => s + i.valor, 0);
  const recebidoPassado = dadosPassados.filter((i) => i.situacao_pagamento === "pago" || i.situacao_pagamento === "cortesia" || i.situacao_pagamento === "garantia").reduce((s, i) => s + i.valor, 0);
  const pendentePassado = totalPassado - recebidoPassado;
  const servicosPassado = dadosPassados.length;

  const variacao = (atual: number, passado: number) => {
    if (passado === 0) return atual > 0 ? 100 : 0;
    return ((atual - passado) / passado) * 100;
  };

  const trendData = useMemo(() => {
    // Agrupar faturamento por dia para o sparkline
    const dias = new Map<string, number>();
    dados.forEach((d) => {
      if (d.date) {
        const k = format(d.date, "yyyy-MM-dd");
        dias.set(k, (dias.get(k) ?? 0) + d.valor);
      }
    });
    return Array.from(dias.values()).map((v) => ({ valor: v }));
  }, [dados]);

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return dados.filter((i) => {
      const alvo = [
        i.descricao,
        i.data,
        i.veiculo ?? "",
        i.placa ?? "",
        i.servico ?? "",
        i.cliente ?? "",
        i.numero != null ? String(i.numero) : "",
        i.numero != null ? numeroOS(i.numero) : "",
      ]
        .join(" ")
        .toLowerCase();
      const okBusca = !termo || alvo.includes(termo);
      const okFiltro =
        filtro === "todos" || (filtro === "pagos" ? (i.situacao_pagamento === "pago" || i.situacao_pagamento === "cortesia" || i.situacao_pagamento === "garantia") : !(i.situacao_pagamento === "pago" || i.situacao_pagamento === "cortesia" || i.situacao_pagamento === "garantia"));
      const okStatus =
        filtroStatus === "todos" ||
        (filtroStatus === "orcamento"
          ? STATUS_ORCAMENTO.includes((i.status ?? "") as never)
          : filtroStatus === "abertos"
            ? STATUS_ABERTOS.includes((i.status ?? "") as never)
            : i.status === filtroStatus);
      return okBusca && okFiltro && okStatus;
    });
  }, [busca, filtro, filtroStatus, dados]);


  const grupos = useMemo(() => {
    return lista.map((item) => [item.id, { itens: [item], date: item.date ?? null }] as const);
  }, [lista]);

  const etapasDiagnostico = {
    respostaBruta: resultadoLancamentos?.totalBruto ?? 0,
    aposCompletarOS: lancamentos.length,
    aposPeriodoPagamento: dados.length,
    aposBuscaStatus: lista.length,
    tabela: grupos.length,
  };

  const labelPeriodo = range
    ? range.start.getTime() === startOfDay(range.end).getTime()
      ? format(range.start, "dd/MM/yyyy")
      : `${format(range.start, "dd/MM/yyyy")} - ${format(range.end, "dd/MM/yyyy")}`
    : "Todo o período";

  const selecionado: DateRange | undefined = rascunho ?? periodo;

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

  function aplicarPeriodo(de: Date, ate: Date) {
    setPeriodo({ from: de, to: ate });
    setRascunho(undefined);
    setCalendarioAberto(false);
  }

  function limparPeriodo() {
    setPeriodo(undefined);
    setRascunho(undefined);
    setCalendarioAberto(false);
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


  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-sm">
            <LayoutList className="h-6 w-6" strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Serviços realizados</h1>
            <p className="text-sm font-medium text-muted-foreground/80">
              {dados.length} lançamentos — {labelPeriodo}
            </p>
          </div>
        </div>
        <Button onClick={abrirNovo} className="h-10 gap-2 rounded-xl bg-success px-5 font-bold shadow-sm hover:bg-success/90 transition-transform active:scale-95">
          <Plus className="h-4 w-4" strokeWidth={3} /> <span>Novo lançamento</span>
        </Button>
      </div>

      <Dialog
        open={aberto}
        onOpenChange={(open) => {
          setAberto(open);
          if (!open) void invalidarLancamentos(queryClient);
        }}
      >
        <DialogContent className="max-h-[90vh] w-[95vw] max-w-[95vw] overflow-hidden flex flex-col p-0 sm:max-w-2xl rounded-[18px] border-primary/20 bg-card shadow-2xl">
          <DialogHeader className="p-6 pb-2">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Car className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <DialogTitle className="text-xl font-bold flex items-center gap-2 pr-4">
                  {editandoId ? "Editar lançamento" : "Novo lançamento"}
                </DialogTitle>
                <p className="text-xs font-medium text-primary uppercase tracking-wider">
                  Etapa {etapa} de 2 — {etapa === 1 ? cfg.rotulo : "Serviço"}
                </p>
              </div>
            </div>
            <DialogDescription className="mt-4 flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-xs leading-relaxed">
              <AlertCircle className="h-4 w-4 shrink-0 text-primary" />
              <span>
                {etapa === 1
                  ? cfg.usaPlaca
                    ? "Informe os dados do veículo. A placa é opcional: digite ou leia por foto."
                    : "Identifique o item atendido pelo nome, marca ou modelo."
                  : "Registre o serviço realizado, o scanner e o valor."}
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-6 py-2 scrollbar-thin scrollbar-thumb-primary/20 scrollbar-track-transparent">

            {/* Input de arquivo invisível mantido para a funcionalidade de foto */}
            <input
              ref={inputFoto}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void aoEscolherFoto(file);
              }}
            />

          {etapa === 1 ? (
            <div className="space-y-5 py-4">
              {cfg.usaPlaca && (
                <div className="space-y-2">
                  <Label htmlFor="placa" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                    <CreditCard className="h-3 w-3" /> Placa (opcional)
                  </Label>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                    <div className="relative min-w-0 group">
                      <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                      <Input
                        id="placa"
                        placeholder="Ex.: ABC1D23"
                        className="safari-input-fix w-full pl-10 font-bold uppercase tracking-widest bg-muted/30 border-primary/10 rounded-xl focus:border-primary/50 transition-all text-base"
                        value={form.placa}
                        onChange={(e) => {
                          const placa = normalizarPlaca(e.target.value);
                          setForm((f) => ({ ...f, placa }));
                          if (placa.length === 7) void preencherPorPlaca(placa);
                        }}
                        onBlur={() => void preencherPorPlaca(form.placa)}
                      />
                    </div>
                    {temPlaca && (
                      <Button
                        type="button"
                        disabled={lendoPlaca}
                        onClick={() => inputFoto.current?.click()}
                        className="shrink-0 rounded-xl border-primary/20 text-primary hover:bg-primary/5 bg-transparent border gap-2 shadow-sm"
                      >
                        {lendoPlaca ? <Loader2 className="animate-spin h-4 w-4" /> : <Camera className="h-4 w-4" />}
                        <span>Foto</span>
                      </Button>
                    )}
                  </div>
                  {buscandoPlaca && (
                    <p className="flex items-center gap-1 text-[10px] text-primary/70 animate-pulse ml-1">
                      <Loader2 className="h-2 w-2 animate-spin" /> Buscando cadastro...
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="veiculo" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{cfg.rotulo}</Label>
                <div className="relative group">
                  <CarFront className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    id="veiculo"
                    placeholder="Ex.: Onix, Strada, CG 160, Caloi Elite..."
                    className="safari-input-fix w-full pl-10 bg-muted/20 border-border rounded-xl text-base"
                    value={form.veiculo}
                    onChange={(e) => setForm({ ...form, veiculo: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="cor" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Cor (opcional)</Label>
                <div className="relative group">
                  <Palette className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    id="cor"
                    placeholder="Selecione a cor"
                    className="safari-input-fix w-full pl-10 bg-muted/20 border-border rounded-xl text-base"
                    value={form.cor}
                    onChange={(e) => setForm((f) => ({ ...f, cor: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Cliente vinculado</Label>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                  <div className="relative min-w-0 group">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors z-10" />
                    <select
                      id="cliente-os"
                      className="safari-input-fix flex h-10 w-full rounded-xl border border-border bg-muted/20 px-3 pl-10 pr-8 text-base ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary/50 transition-all appearance-none"
                      value={clienteId ?? ""}
                      onChange={(e) => {
                        const id = e.target.value || null;
                        setClienteId(id);
                        const c = clientes.find((x) => x.id === id);
                        setForm((f) => ({ ...f, cliente: c?.nome ?? "" }));
                      }}
                    >
                      <option value="">Selecione um cliente</option>
                      {clientes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome} {c.telefone ? ` · ${c.telefone}` : ""}
                        </option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-muted-foreground">
                      <ChevronRight className="h-4 w-4 rotate-90" />
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setClienteDialogAberto(true)}
                    className="shrink-0 rounded-xl border-primary/20 text-primary hover:bg-primary/5 bg-transparent border gap-1"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Novo</span>
                  </Button>
                </div>
              </div>

              <Collapsible open={maisInfoAberto} onOpenChange={setMaisInfoAberto}>
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between rounded-xl border border-primary/10 bg-muted/30 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-primary/5"
                  >
                    <span>Mais informações do {cfg.rotulo.toLowerCase()}</span>
                    <ChevronRight
                      className={cn(
                        "h-4 w-4 shrink-0 text-primary transition-transform duration-200",
                        maisInfoAberto ? "-rotate-90" : "rotate-90",
                      )}
                    />
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                  <div ref={maisInfoRef} className="space-y-4 pt-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="marca" className="text-xs font-semibold text-muted-foreground">Marca</Label>
                        <div className="relative group">
                          <CarFront className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                          <Input
                            id="marca"
                            className="safari-input-fix w-full pl-10 bg-muted/30 border-primary/10 rounded-xl text-base"
                            value={form.marca}
                            onChange={(e) => setForm((f) => ({ ...f, marca: e.target.value }))}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="modelo" className="text-xs font-semibold text-muted-foreground">Modelo</Label>
                        <div className="relative group">
                          <CarFront className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                          <Input
                            id="modelo"
                            className="safari-input-fix w-full pl-10 bg-muted/30 border-primary/10 rounded-xl text-base"
                            value={form.modelo}
                            onChange={(e) => setForm((f) => ({ ...f, modelo: e.target.value }))}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ano" className="text-xs font-semibold text-muted-foreground">Ano</Label>
                        <div className="relative group">
                          <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                          <Input
                            id="ano"
                            className="safari-input-fix w-full pl-10 bg-muted/20 border-border rounded-xl text-base"
                            value={form.ano}
                            onChange={(e) => setForm((f) => ({ ...f, ano: e.target.value }))}
                          />
                        </div>
                      </div>
                    </div>

                    {cfg.usaPlaca && (
                      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
                        {([
                          { key: "combustivel" as const, label: "Combustível", icone: Fuel, opcoes: COMBUSTIVEIS },
                          { key: "categoria" as const, label: "Tipo de veículo", icone: Tag, opcoes: TIPOS_VEICULO },
                          { key: "uf" as const, label: "UF", icone: MapPin, opcoes: UFS },
                        ]).map(({ key, label, icone: Icone, opcoes }) => (
                          <div key={key} className="space-y-2">
                            <Label htmlFor={key} className="text-xs font-semibold text-muted-foreground">{label}</Label>
                            <div className="relative group">
                              <Icone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors z-10 pointer-events-none" />
                              <Select
                                value={form[key] || "__none__"}
                                onValueChange={(v) =>
                                  setForm((f) => ({ ...f, [key]: v === "__none__" ? "" : v }))
                                }
                              >
                                <SelectTrigger id={key} className="h-10 w-full pl-10 bg-muted/20 border-border rounded-xl text-xs">
                                  <SelectValue placeholder="Não informado" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="__none__">Não informado</SelectItem>
                                  {opcoes.map((o) => (
                                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>
          ) : (


            <div className="space-y-4 py-4">
              <div className="rounded-xl bg-muted/20 border border-border p-4 shadow-inner">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 border border-primary/20 text-primary">
                    <CarFront className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-bold text-foreground">
                      {form.veiculo || form.modelo || "Veículo"} {form.placa && `· ${form.placa}`}
                    </p>
                    <p className="text-xs text-muted-foreground font-medium">
                      {[form.marca, form.ano, form.cor].filter(Boolean).join(" · ") || "Sem dados adicionais"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="data">📅 Data</Label>
                <Input
                  id="data"
                  type="date"
                  className="safari-input-fix text-base"
                  value={form.data}
                  onChange={(e) => setForm({ ...form, data: e.target.value })}
                />
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground">Serviços e peças</p>
                    <p className="text-xs text-muted-foreground">
                      Adicione os serviços realizados e as peças utilizadas nesta OS.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      setItens((l) => {
                        const item = novoItem();
                        setItemAberto(item.key);
                        return [...l, item];
                      })
                    }
                    className="shrink-0 gap-1 rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90"
                  >
                    <Plus className="h-4 w-4" /> Adicionar item
                  </Button>
                </div>

                {itens.length === 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setItens(() => {
                        const item = novoItem();
                        setItemAberto(item.key);
                        return [item];
                      })
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-primary/30 bg-primary/5 px-4 py-6 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
                  >
                    <Plus className="h-4 w-4" /> Adicionar item
                  </button>
                )}

                {itens.map((item, idx) => {
                  const expandido = itemAberto === item.key;
                  const ehPeca = item.tipo === "peca";
                  return (
                  <div
                    key={item.key}
                    className="rounded-xl border border-primary/15 bg-muted/10 p-3 transition-colors"
                  >
                    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        {ehPeca ? <Package className="h-4 w-4" /> : <Wrench className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {item.nome.trim() || `Item ${idx + 1}`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {ehPeca ? "Peça / produto" : "Mão de obra"}
                          {item.valor ? ` · ${brl(parseMoeda(item.valor))}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={expandido ? "Recolher item" : "Editar item"}
                          onClick={() => setItemAberto(expandido ? null : item.key)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label="Excluir item"
                          onClick={() => {
                            setItens((l) => l.filter((x) => x.key !== item.key));
                            if (expandido) setItemAberto(null);
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>

                    {expandido && (
                    <div ref={expandido ? itemAbertoRef : undefined} className="mt-3 space-y-3 border-t border-border/60 pt-3">
                    <div className="grid grid-cols-2 gap-2">
                      {(["servico", "peca"] as const).map((t) => (
                        <Button
                          key={t}
                          type="button"
                          size="sm"
                          variant={item.tipo === t ? "default" : "secondary"}
                          className="rounded-xl"
                          onClick={() =>
                            setItens((l) =>
                              l.map((x) => (x.key === item.key ? { ...x, tipo: t } : x)),
                            )
                          }
                        >
                          {t === "servico" ? "Mão de obra" : "Peça / produto"}
                        </Button>
                      ))}
                    </div>

                    {catalogo.length > 0 && (
                      <Select
                        value={item.servico_id ?? "livre"}
                        onValueChange={(v) =>
                          setItens((l) =>
                            l.map((x) => {
                              if (x.key !== item.key) return x;
                              if (v === "livre")
                                return { ...x, servico_id: null };
                              const s = catalogo.find((c) => c.id === v);
                              return {
                                ...x,
                                servico_id: v,
                                salvarNoCatalogo: false,
                                nome: s?.nome ?? x.nome,
                                valor:
                                  s && Number(s.valor_padrao) > 0
                                    ? moedaParaCampo(s.valor_padrao)
                                    : x.valor,
                              };
                            }),
                          )
                        }
                      >
                        <SelectTrigger className="rounded-xl bg-muted/20">
                          <SelectValue placeholder="Buscar no catálogo (opcional)" />
                        </SelectTrigger>
                        <SelectContent>
                          {catalogo.map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.nome}
                            </SelectItem>
                          ))}
                          <SelectItem value="livre">+ Digitar outro item</SelectItem>
                        </SelectContent>
                      </Select>
                    )}

                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        placeholder={ehPeca ? "Ex.: Alternador Bosch 120A" : "Ex.: Troca do alternador"}
                        aria-label="Descrição"
                        className="safari-input-fix rounded-xl bg-muted/20 text-base"
                        value={item.nome}
                        onChange={(e) =>
                          setItens((l) =>
                            l.map((x) =>
                              x.key === item.key ? { ...x, nome: e.target.value } : x,
                            ),
                          )
                        }
                      />
                      <Input
                        inputMode="decimal"
                        aria-label="Valor"
                        placeholder="Valor (R$ 150,00)"
                        className="rounded-xl bg-muted/20 text-base"
                        value={item.valor}
                        onChange={(e) =>
                          setItens((l) =>
                            l.map((x) =>
                              x.key === item.key ? { ...x, valor: mascaraMoeda(e.target.value) } : x,
                            ),
                          )
                        }
                      />
                    </div>

                    {ehPeca && (
                      <div className="space-y-2">
                        <div className="grid gap-2 sm:grid-cols-2">
                          {temEstoque && (
                          <div className="flex gap-2">
                          <Select
                            value={item.produto_id ?? "avulso"}
                            onValueChange={(v) =>
                              setItens((l) =>
                                l.map((x) => {
                                  if (x.key !== item.key) return x;
                                  if (v === "avulso") return { ...x, produto_id: null };
                                  const p = produtosEstoque.find((pr) => pr.id === v);
                                  return {
                                    ...x,
                                    produto_id: v,
                                    nome: x.nome.trim() || (p?.nome ?? ""),
                                    valor: x.valor || (p ? moedaParaCampo(p.preco_venda) : ""),
                                    custo: x.custo || (p ? moedaParaCampo(p.preco_custo) : ""),
                                  };
                                }),
                              )
                            }
                          >
                            <SelectTrigger className="rounded-xl bg-muted/20">
                              <SelectValue placeholder="Produto do estoque (opcional)" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="avulso">Peça avulsa (sem estoque)</SelectItem>
                              {produtosEstoque.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.nome} — saldo {qtdFmt(p.quantidade)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Ler código de barras"
                            className="h-10 w-10 shrink-0 rounded-xl border-primary/20"
                            onClick={() => setItemScanner(item.key)}
                          >
                            <ScanBarcode className="h-4 w-4" />
                          </Button>
                          </div>
                          )}

                          <Input
                            inputMode="numeric"
                            aria-label="Quantidade"
                            placeholder="Quantidade"
                            className="safari-input-fix rounded-xl bg-muted/20 text-base"
                            value={item.quantidade}
                            onChange={(e) =>
                              setItens((l) =>
                                l.map((x) =>
                                  x.key === item.key ? { ...x, quantidade: e.target.value } : x,
                                ),
                              )
                            }
                          />
                        </div>
                        <Input
                          inputMode="decimal"
                          aria-label="Custo da peça"
                          placeholder="Custo da peça (R$) — uso interno"
                          className="rounded-xl bg-muted/20 text-base"
                          value={item.custo}
                          onChange={(e) =>
                            setItens((l) =>
                              l.map((x) =>
                                x.key === item.key ? { ...x, custo: mascaraMoeda(e.target.value) } : x,
                              ),
                            )
                          }
                        />
                      </div>
                    )}

                    {!item.servico_id &&
                      item.nome.trim().length > 1 &&
                      !catalogo.some(
                        (s) => chaveServico(s.nome) === chaveServico(item.nome),
                      ) && (
                        <label className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Checkbox
                            checked={item.salvarNoCatalogo}
                            onCheckedChange={(v) =>
                              setItens((l) =>
                                l.map((x) =>
                                  x.key === item.key
                                    ? { ...x, salvarNoCatalogo: v === true }
                                    : x,
                                ),
                              )
                            }
                          />
                          Salvar este item no meu catálogo
                        </label>
                      )}

                    <Button
                      type="button"
                      size="sm"
                      disabled={!item.nome.trim()}
                      onClick={() => setItemAberto(null)}
                      className="w-full rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      Adicionar
                    </Button>
                    </div>
                    )}
                  </div>
                  );
                })}

                <div className="rounded-xl border border-primary/25 bg-primary/5 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-foreground">Total da OS</span>
                    <span className="text-lg font-black tabular-nums text-primary">
                      {money(totalLancamento)}
                    </span>
                  </div>
                  {(valorPecas > 0 || valorScanner > 0) && (
                    <div className="mt-2 space-y-1 border-t border-primary/15 pt-2 text-xs text-muted-foreground">
                      <div className="flex justify-between">
                        <span>Mão de obra</span>
                        <span className="tabular-nums">{money(valorMaoObra)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Peças / produtos</span>
                        <span className="tabular-nums">{money(valorPecas)}</span>
                      </div>
                      {valorScanner > 0 && (
                        <div className="flex justify-between">
                          <span>Scanner</span>
                          <span className="tabular-nums">{money(valorScanner)}</span>
                        </div>
                      )}
                      {custoPecas > 0 && (
                        <div className="flex justify-between">
                          <span>Lucro estimado (uso interno)</span>
                          <span className="tabular-nums">{money(lucroEstimado)}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>


              <div className="space-y-3 rounded-xl border border-border bg-muted/10 p-4">
                <Label>☑ Utilizou scanner?</Label>
                <div className="flex gap-2">
                  {[true, false].map((op) => (
                    <Button
                      key={String(op)}
                      type="button"
                      size="sm"
                      variant={form.usouScanner === op ? "default" : "secondary"}
                      onClick={() => setForm({ ...form, usouScanner: op, valorScanner: op ? form.valorScanner : "" })}
                    >
                      {op ? "Sim" : "Não"}
                    </Button>
                  ))}
                </div>
                {form.usouScanner && (
                  <div className="space-y-2 pt-2">
                    <Label htmlFor="valorScanner" className="text-xs font-semibold text-muted-foreground">💻 Valor do scanner (R$)</Label>
                    <Input
                      id="valorScanner"
                      inputMode="decimal"
                      placeholder="0,00"
                      className="safari-input-fix text-base"
                      value={form.valorScanner}
                      onChange={(e) => setForm({ ...form, valorScanner: mascaraMoeda(e.target.value) })}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold text-muted-foreground">📌 Situação da OS</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Situação" />
                  </SelectTrigger>
                  <SelectContent>
                    {OS_STATUS_SELECIONAVEIS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-4 rounded-xl border border-border bg-muted/10 p-4 shadow-inner">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-muted-foreground">💳 Situação do pagamento</Label>
                  <Select
                    value={form.situacaoPagamento}
                    onValueChange={(v) => setForm({ ...form, situacaoPagamento: v })}
                  >
                    <SelectTrigger className="bg-card">
                      <SelectValue placeholder="Selecione a situação" />
                    </SelectTrigger>
                    <SelectContent>
                      {SITUACOES_PAGAMENTO.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {form.situacaoPagamento === "pago_parcialmente" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-1">
                    <Label htmlFor="valorRecebido" className="text-xs font-semibold text-muted-foreground">Valor recebido (R$)</Label>
                    <Input
                      id="valorRecebido"
                      inputMode="decimal"
                      placeholder="0,00"
                      className="safari-input-fix text-base bg-card"
                      value={form.valorRecebido}
                      onChange={(e) => {
                        const val = parseMoeda(e.target.value);
                        if (val > totalLancamento) {
                          toast.error("O valor recebido não pode ser maior que o total");
                          return;
                        }
                        setForm({ ...form, valorRecebido: mascaraMoeda(e.target.value) });
                      }}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Saldo restante: <span className="font-bold text-primary">{brl(totalLancamento - parseMoeda(form.valorRecebido))}</span>
                    </p>
                  </div>
                )}

                {form.situacaoPagamento === "a_prazo" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-1">
                    <Label htmlFor="dataPrevista" className="text-xs font-semibold text-muted-foreground">Data prevista para pagamento</Label>
                    <Input
                      id="dataPrevista"
                      type="date"
                      className="safari-input-fix text-base bg-card"
                      value={form.dataPrevistaPagamento}
                      onChange={(e) => setForm({ ...form, dataPrevistaPagamento: e.target.value })}
                    />
                  </div>
                )}
              </div>

              <Collapsible open={maisOpcoesAberto} onOpenChange={setMaisOpcoesAberto}>
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-left transition-colors hover:bg-primary/10"
                  >
                    <span className="text-sm font-semibold text-foreground">Mais opções do serviço</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-primary transition-transform ${maisOpcoesAberto ? "rotate-180" : ""}`} />
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
                  <div ref={maisOpcoesRef} className="space-y-4 pt-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-muted-foreground">Forma de pagamento</Label>
                    <Select
                      value={form.formaPagamento || "nao_informado"}
                      onValueChange={(v) =>
                        setForm({ ...form, formaPagamento: v === "nao_informado" ? "" : v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Não informado" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nao_informado">Não informado</SelectItem>
                        {FORMAS_PAGAMENTO.map((f) => (
                          <SelectItem key={f.value} value={f.value}>
                            {f.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {temEquipe && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-muted-foreground">Responsável</Label>
                    <Select
                      value={form.responsavelId || "sem_responsavel"}
                      onValueChange={(v) =>
                        setForm({ ...form, responsavelId: v === "sem_responsavel" ? "" : v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Sem responsável" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sem_responsavel">Sem responsável</SelectItem>
                        {equipeSelecionavel.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.nome}
                            {f.funcao ? ` — ${f.funcao}` : ""}
                            {f.ativo ? "" : " (inativo)"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  )}
                  <div className="space-y-4 rounded-xl border border-border bg-muted/10 p-4 shadow-inner">
                    <div className="space-y-2">
                      <Label htmlFor="observacoes" className="text-xs font-semibold text-muted-foreground">📝 Observações (opcional)</Label>
                      <Textarea
                        id="observacoes"
                        placeholder="Detalhes do atendimento, laudo técnico ou avisos importantes..."
                        className="min-h-[100px] resize-none border-border bg-card"
                        value={form.observacoes}
                        onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
                      />
                    </div>
                  </div>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {editandoId && temAnexos && (
                <div className="space-y-2">
                  <Label>Fotos da OS</Label>
                  <OsAnexos lancamentoId={editandoId} />
                </div>
              )}

            </div>

          )}
        </div>
          <DialogFooter className="sticky bottom-0 bg-card p-6 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] border-t mt-auto flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end [&>button]:w-full sm:[&>button]:w-auto">
            {etapa === 1 ? (
              <>
                <Button 
                  variant="outline" 
                  onClick={() => setAberto(false)}
                  className="rounded-xl border-primary/20 hover:bg-primary/5"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => setEtapa(2)}
                  disabled={
                    !form.placa.trim() &&
                    !form.veiculo.trim() &&
                    !form.modelo.trim() &&
                    !form.marca.trim()
                  }
                  className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/20 gap-2"
                >
                  Continuar para o serviço
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <Button 
                  variant="outline" 
                  onClick={() => setEtapa(1)}
                  className="rounded-xl border-primary/20 hover:bg-primary/5"
                >
                  Voltar
                </Button>
                <Button
                  onClick={() => criar.mutate()}
                  disabled={itens.every((i) => !i.nome.trim()) || criar.isPending}
                  className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/20"
                >
                  {criar.isPending ? <Loader2 className="animate-spin" /> : null}
                  {editandoId ? "Salvar alterações" : "Salvar lançamento"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ClienteDialog
        open={clienteDialogAberto}
        onOpenChange={setClienteDialogAberto}
        onSaved={(c) => {
          void recarregarClientes();
          setClienteId(c.id);
          setForm((f) => ({ ...f, cliente: c.nome }));
        }}
      />





      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {podeFinanceiro && (
          <>
            <Kpi 
              icon={Wallet} 
              label="Total faturado" 
              valor={brl(total)} 
              tone="success" 
              variacao={variacao(total, totalPassado)} 
              sparkline={trendData}
            />
            <Kpi 
              icon={CheckCircle2} 
              label="Recebido" 
              valor={brl(recebido)} 
              tone="success" 
              variacao={variacao(recebido, recebidoPassado)}
              sparkline={trendData.map(d => ({ valor: d.valor * 0.7 }))}
            />
            <Kpi 
              icon={AlertCircle} 
              label="Pendente" 
              valor={brl(pendente)} 
              tone="warning" 
              variacao={variacao(pendente, pendentePassado)}
              sparkline={trendData.map(d => ({ valor: d.valor * 0.3 }))}
            />
          </>
        )}
        <Kpi 
          icon={Wrench} 
          label="Serviços" 
          valor={String(dados.length)} 
          tone="default" 
          variacao={variacao(dados.length, servicosPassado)}
          sparkline={trendData.map(() => ({ valor: Math.random() * 10 }))}
        />
      </div>

      <Card className="border-border/50 bg-card/40 backdrop-blur-sm">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative min-w-[280px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/60" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder={`Buscar por nº da OS, cliente, ${cfg.usaPlaca ? "placa, " : ""}${cfg.rotulo.toLowerCase()}, serviço ou data...`}
                className="h-10 border-border/50 bg-background/50 pl-9 transition-colors focus:bg-background"
              />
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <Popover
                open={calendarioAberto}
                onOpenChange={(aberto) => {
                  setCalendarioAberto(aberto);
                  if (aberto) setCampoData("inicio");
                  else setRascunho(undefined);
                }}
              >
                <PopoverTrigger asChild>
                  <Button variant="outline" className="h-10 gap-2 border-border/50 bg-background/50 px-4 hover:bg-background">
                    <CalendarDays className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">{labelPeriodo}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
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
                  <Calendar
                    mode="single"
                    defaultMonth={(campoData === "inicio" ? selecionado?.from : selecionado?.to) ?? hoje}
                    selected={campoData === "inicio" ? selecionado?.from : selecionado?.to}
                    onSelect={(data) => selecionarData(data)}
                    numberOfMonths={1}
                    locale={ptBR}
                    className="pointer-events-auto"
                  />
                  <div className="flex items-center justify-between gap-2 border-t p-3">
                    <Button size="sm" variant="ghost" onClick={limparPeriodo}>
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
              </Popover>

              {periodo?.from && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setPeriodo(undefined)}
                  className="h-10 w-10 text-muted-foreground hover:text-destructive"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}

              <div className="flex rounded-xl bg-background/50 p-1 shadow-inner border border-border/50">
                {(["todos", "pagos", "pendentes"] as const).map((f) => (
                  <Button
                    key={f}
                    size="sm"
                    variant={filtro === f ? "default" : "ghost"}
                    onClick={() => {
                      setFiltro(f);
                    }}
                    className={cn(
                      "h-8 rounded-lg px-4 text-xs font-bold capitalize transition-all",
                      filtro === f ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-background"
                    )}
                  >
                    {f}
                  </Button>
                ))}
              </div>

              <Select value={filtroStatus} onValueChange={mudarFiltroStatus}>
                <SelectTrigger className="h-10 w-[200px] border-border/50 bg-background/50 focus:bg-background">
                  <SelectValue placeholder="Situação" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todas as situações</SelectItem>
                  <SelectItem value="abertos">Serviços em aberto</SelectItem>
                  <SelectItem value="orcamento">Somente orçamentos</SelectItem>
                  {OS_STATUS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/50 pt-4 text-sm">
            <span className="font-semibold text-foreground">
              {totalRegistros} {totalRegistros === 1 ? "registro carregado" : "registros carregados"}
            </span>
            {lista.length !== totalRegistros && (
              <span className="text-muted-foreground">
                {lista.length} de {totalRegistros} exibidos
              </span>
            )}
          </div>

          {isSuperAdmin && (
            <div className="mt-3 border border-warning/40 bg-warning/5 p-3 text-xs text-foreground" role="status">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">Diagnóstico temporário da consulta</p>
                  <p className="mt-1 text-muted-foreground">
                    Organização: <span className="font-mono text-foreground">{orgId ?? "indisponível"}</span>
                  </p>
                  <p className="text-muted-foreground">
                    Fonte: <span className="font-mono text-foreground">{origemConsultada}</span> · financeiro: {podeFinanceiro ? "sim" : "não"}
                  </p>
                  <p className="text-muted-foreground">
                    Estado: {buscandoLancamentos ? "atualizando" : falhouLancamentos ? "erro" : carregouLancamentos ? "sucesso" : "aguardando"}
                    {lancamentosAtualizadosEm > 0 ? ` · ${new Date(lancamentosAtualizadosEm).toLocaleTimeString("pt-BR")}` : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!orgId || buscandoLancamentos}
                  onClick={() => void atualizarDiagnostico()}
                >
                  {buscandoLancamentos && <Loader2 className="h-4 w-4 animate-spin" />}
                  Atualizar diagnóstico
                </Button>
              </div>

              <p className="mt-3 font-mono text-muted-foreground">
                Backend {etapasDiagnostico.respostaBruta} → completarOS {etapasDiagnostico.aposCompletarOS} → período/pagamento {etapasDiagnostico.aposPeriodoPagamento} → busca/status {etapasDiagnostico.aposBuscaStatus} → tabela {etapasDiagnostico.tabela}
              </p>
              <p className="mt-1 text-muted-foreground">
                Filtros no backend: somente organization_id. Sem filtro de data, limite ou paginação.
              </p>
              {falhouLancamentos && (
                <p className="mt-2 text-destructive">
                  Erro: {erroLancamentos instanceof Error ? erroLancamentos.message : "falha desconhecida"}
                </p>
              )}
              <details className="mt-2">
                <summary className="cursor-pointer font-medium">OS criadas de 25 a 28/08 ({resultadoLancamentos?.recorteSeguro.length ?? 0})</summary>
                <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded bg-muted p-2 text-[11px]">
                  {JSON.stringify(resultadoLancamentos?.recorteSeguro ?? [], null, 2)}
                </pre>
              </details>
            </div>
          )}

          <div className="mt-3 overflow-x-auto">
            <Table className="relative min-w-[1000px]">
              <TableHeader className="bg-muted/30">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[80px] text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">OS</TableHead>
                  <TableHead className="w-[100px] text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">Data</TableHead>
                  <TableHead className="w-[180px] text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">{cfg.rotulo}</TableHead>
                  <TableHead className="w-[200px] text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">Serviço</TableHead>
                  <TableHead className="w-[120px] text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">Situação</TableHead>
                  <TableHead className="text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">Valor</TableHead>
                  <TableHead className="text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">Scanner</TableHead>
                  <TableHead className="text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">Valor Scanner</TableHead>
                  <TableHead className="text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">Total</TableHead>
                  <TableHead className="text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">Situação</TableHead>
                  <TableHead className="text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {grupos.map(([chave, grupo]) => (
                  <Fragment key={chave}>
                    {grupo.itens.map((item: any) => {
                      const scanner = item.valorScanner ?? 0;
                      const servicoValor = item.valor - scanner;
                      
                      return (
                        <TableRow key={item.id} className="group transition-colors hover:bg-muted/20">
                          <TableCell>
                            <span className="inline-flex h-7 items-center justify-center rounded-lg bg-muted/50 px-2.5 font-mono text-[11px] font-bold text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary">
                              {numeroOS(item.numero)}
                            </span>
                          </TableCell>
                          
                          <TableCell className="text-[12px] font-medium text-muted-foreground/80">
                            {item.data}
                          </TableCell>
                          
                          <TableCell>
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[13px] font-bold tracking-tight text-foreground">{item.veiculo || item.descricao}</span>
                              {item.placa && (
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">{item.placa}</span>
                              )}
                              {item.cliente && (
                                <span className="text-[10px] font-medium text-primary/70">{item.cliente}</span>
                              )}
                            </div>
                          </TableCell>

                          <TableCell>
                            <div className="flex flex-col gap-0.5">
                              <span className="line-clamp-1 text-[12px] font-medium text-muted-foreground/80">{item.servico || item.tipo}</span>
                              {item.responsavel && (
                                <span className="text-[10px] font-medium text-muted-foreground/60">Resp.: {item.responsavel}</span>
                              )}
                            </div>
                          </TableCell>
                          
                          <TableCell>
                            {item.dbId ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button type="button" className="transition-opacity hover:opacity-80 focus:outline-none">
                                    <StatusBadge status={item.status ?? ""} />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start" className="w-48">
                                  {OS_STATUS_SELECIONAVEIS.map((s) => (
                                    <DropdownMenuItem
                                      key={s.value}
                                      className="text-xs font-medium"
                                      onClick={() => mudarStatus.mutate({ id: item.dbId!, status: s.value })}
                                    >
                                      {s.label}
                                    </DropdownMenuItem>
                                  ))}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : (
                              <StatusBadge status={item.status ?? ""} />
                            )}
                          </TableCell>
                          
                          <TableCell className="text-right tabular-nums text-[12px] font-medium text-muted-foreground">{money(servicoValor)}</TableCell>
                          <TableCell className="text-center">
                            <span className={cn(
                              "text-[10px] font-bold uppercase tracking-wider",
                              item.usouScanner ? "text-primary" : "text-muted-foreground/40"
                            )}>
                              {item.usouScanner ? "Sim" : "Não"}
                            </span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-[12px] font-medium text-muted-foreground">{money(scanner)}</TableCell>
                          <TableCell className="text-right tabular-nums text-[13px] font-bold text-foreground">{money(item.valor)}</TableCell>
                          
                          <TableCell className="text-center">
                            <span
                              className={cn(
                                "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[10px] font-bold uppercase tracking-wider shadow-sm",
                                item.situacao_pagamento === "pago" || item.situacao_pagamento === "cortesia" || item.situacao_pagamento === "garantia"
                                  ? "bg-success/15 text-success"
                                  : "bg-destructive/15 text-destructive",
                              )}
                            >
                              {item.situacao_pagamento === "pago" ? "Pago" : 
                               item.situacao_pagamento === "pago_parcialmente" ? "Parcial" :
                               item.situacao_pagamento === "cortesia" ? "Cortesia" :
                               item.situacao_pagamento === "garantia" ? "Garantia" : "Pendente"}
                            </span>
                          </TableCell>
                          
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-0.5">
                              {item.dbId && STATUS_ORCAMENTO.includes((item.status ?? "") as never) && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 text-success hover:bg-success/10"
                                  onClick={() => mudarStatus.mutate({ id: item.dbId!, status: "aprovado", aprovacao: "aprovado" })}
                                >
                                  <ThumbsUp className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              
                              {item.dbId && (
                                <>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:bg-muted" aria-label="Imprimir documento">
                                        <Printer className="h-4 w-4" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                      <DropdownMenuItem onClick={() => void abrirDocumento(item, "orcamento")}>Orçamento</DropdownMenuItem>
                                      <DropdownMenuItem onClick={() => void abrirDocumento(item, "os")}>Ordem de serviço</DropdownMenuItem>
                                      <DropdownMenuItem onClick={() => void abrirDocumento(item, "recibo")}>Recibo</DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>

                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:bg-muted" aria-label="Enviar WhatsApp">
                                        <MessageCircle className="h-4 w-4" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                      {MENSAGENS.map((m) => (
                                        <DropdownMenuItem key={m.tipo} onClick={() => abrirWhatsapp(item, m.tipo)}>
                                          {m.label}
                                        </DropdownMenuItem>
                                      ))}
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem onClick={() => void enviarEmailCliente(item, "criada")}>
                                        E-mail: serviço registrado
                                      </DropdownMenuItem>
                                      <DropdownMenuItem onClick={() => void enviarEmailCliente(item, "concluida")}>
                                        E-mail: serviço concluído
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>

                                  {temPortal && (
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:bg-muted" aria-label="Link do cliente">
                                          <Link2 className="h-4 w-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end">
                                        <DropdownMenuItem onClick={() => void copiarLink(item)}>
                                          <Copy className="h-4 w-4 mr-2" /> Copiar link
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => alterarLink.mutate({ id: item.dbId!, ativo: false })}>
                                          <Ban className="h-4 w-4 mr-2" /> Desativar link
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => alterarLink.mutate({ id: item.dbId!, ativo: true })}>
                                          <Link2 className="h-4 w-4 mr-2" /> Gerar novo link
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  )}

                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-8 w-8 text-muted-foreground hover:bg-muted"
                                    onClick={() => {
                                      const row = lancamentos.find((l) => l.id === item.dbId);
                                      if (row) abrirEdicao(row);
                                    }}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>

                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-8 w-8 text-destructive/60 hover:bg-destructive/10 hover:text-destructive"
                                    onClick={() => remover.mutate(item.dbId!)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </Fragment>
                ))}
                {grupos.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                      Nenhum lançamento encontrado.
                    </TableCell>

                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <OsDocumento
        open={documento !== null}
        onOpenChange={(v) => !v && setDocumento(null)}
        tipo={documento?.tipo ?? "os"}
        dados={documento?.dados ?? null}
      />

      <Dialog open={recusando !== null} onOpenChange={(v) => !v && setRecusando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recusar orçamento {recusando?.numero}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="motivo">Motivo da recusa (opcional)</Label>
            <Textarea
              id="motivo"
              placeholder="Ex.: cliente achou o valor alto"
              value={motivoRecusa}
              onChange={(e) => setMotivoRecusa(e.target.value)}
            />
          </div>
          <DialogFooter className="p-6 pt-0">
            <Button variant="outline" onClick={() => setRecusando(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!recusando) return;
                mudarStatus.mutate({
                  id: recusando.id,
                  status: "recusado",
                  aprovacao: "recusado",
                  motivo: motivoRecusa.trim() || null,
                });
                setRecusando(null);
              }}
            >
              Confirmar recusa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CodigoBarrasScanner
        aberto={itemScanner !== null}
        onOpenChange={(v) => !v && setItemScanner(null)}
        onLido={(codigo) => {
          const key = itemScanner;
          setItemScanner(null);
          if (!key) return;
          const alvo = normalizarCodigo(codigo);
          const p = produtosEstoque.find(
            (pr) => normalizarCodigo(pr.codigo_barras) === alvo && alvo.length > 0,
          );
          if (!p) {
            toast.error("Nenhum produto do estoque com este código de barras.");
            return;
          }
          setItens((l) =>
            l.map((x) =>
              x.key === key
                ? {
                    ...x,
                    produto_id: p.id,
                    nome: x.nome.trim() || p.nome,
                    valor: x.valor || moedaParaCampo(p.preco_venda),
                    custo: x.custo || moedaParaCampo(p.preco_custo),
                  }
                : x,
            ),
          );
          toast.success(`${p.nome} selecionado.`);
        }}
      />
    </div>

  );
}

function Kpi({
  icon: Icon,
  label,
  valor,
  tone,
  variacao,
  sparkline = [],
}: {
  icon: React.ElementType;
  label: string;
  valor: string;
  tone: "default" | "success" | "danger" | "warning";
  variacao?: number;
  sparkline?: { valor: number }[];
}) {
  const isPos = (variacao ?? 0) >= 0;
  
  return (
    <Card className="overflow-hidden border-border bg-card shadow-sm transition-all hover:bg-muted dark:border-border/50 dark:bg-card/40 dark:backdrop-blur-sm dark:hover:bg-card/60">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-1 flex-col gap-1.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className={cn(
                "flex h-9 w-9 items-center justify-center rounded-2xl shadow-inner",
                tone === "success" && "bg-success/15 text-success",
                tone === "danger" && "bg-destructive/15 text-destructive",
                tone === "warning" && "bg-warning/15 text-warning-foreground",
                tone === "default" && "bg-accent/15 text-accent-foreground",
              )}>
                <Icon className="h-5 w-5" strokeWidth={2.5} />
              </span>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80">{label}</p>
            </div>
            
            <div className="mt-1 flex items-baseline gap-2">
              <p className="truncate text-2xl font-bold tracking-tight text-foreground drop-shadow-sm">
                {valor}
              </p>
            </div>

            {variacao !== undefined && (
              <div className={cn(
                "flex items-center gap-1 text-[11px] font-bold tracking-tight",
                isPos ? "text-success" : "text-destructive"
              )}>
                {isPos ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                <span>{Math.abs(variacao).toFixed(1)}%</span>
                <span className="font-medium text-muted-foreground/60 ml-0.5">vs período anterior</span>
              </div>
            )}
          </div>

          {sparkline.length > 0 && (
            <div className="hidden w-24 h-12 pt-6 sm:block">
              <Sparkline 
                data={sparkline} 
                color={tone === "success" ? "#22C55E" : tone === "danger" ? "#EF4444" : "#2563EB"} 
                height={32} 
              />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
