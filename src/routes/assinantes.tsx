import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArchiveRestore,
  Award,
  Briefcase,
  Building2,
  CheckCircle,
  Crown,
  Eye,
  FlaskConical,
  Loader2,
  PauseCircle,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { ConfirmDialog, EmptyState, IconButton, ResponsiveTable } from "@/components/ui-padrao";
import { brl, cn, mascaraMoeda, moedaParaCampo, parseMoeda } from "@/lib/utils";
import { useAcesso } from "@/hooks/use-acesso";
import {
  acaoAssinatura,
  arquivarAssinante,
  criarAssinante,
  detalharAssinante,
  editarAssinante,
  listarAssinantes,
  registrarPagamento,
  resumoAssinaturas,
} from "@/lib/assinaturas.functions";
import {
  PLANOS,
  STATUS,
  planoLabel,
  statusClasse,
  statusLabel,
  acaoLabel,
  type Plano,
  type StatusAssinatura,
} from "@/lib/assinaturas.server";


export const Route = createFileRoute("/assinantes")({
  head: () => ({
    meta: [
      { title: "Controle de Assinantes | Gestor Pro" },
      {
        name: "description",
        content:
          "Painel do administrador geral: oficinas assinantes, planos, status, vencimentos e receita mensal.",
      },
      { property: "og:title", content: "Controle de Assinantes | Gestor Pro" },
      {
        property: "og:description",
        content: "Gerencie oficinas, planos e assinaturas do sistema Gestor Pro.",
      },
    ],
  }),
  component: AssinantesPage,
});

const moeda = (v: number) => brl(v || 0);

const dataBr = (v?: string | null) => {
  if (!v) return "—";
  const [a, m, d] = v.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};

type Assinante = {
  id: string;
  nome: string;
  responsavel: string | null;
  telefone: string | null;
  email: string | null;
  created_at: string;
  arquivada_em: string | null;
  usuarios: number;

  assinatura: {
    plano: Plano;
    status: StatusAssinatura;
    valor_mensal: number;
    data_inicio: string | null;
    data_vencimento: string | null;
    proxima_cobranca: string | null;
    teste_fim: string | null;
    observacoes: string | null;
  } | null;
};

/** Em teste válido o plano efetivo é Premium; teste vencido não vale plano nenhum. */
function testeValidoDe(a: { status: StatusAssinatura; teste_fim: string | null } | null) {
  return Boolean(
    a && a.status === "teste" && a.teste_fim && new Date(`${a.teste_fim}T23:59:59`) >= new Date(),
  );
}

function testeExpiradoDe(a: { status: StatusAssinatura; teste_fim: string | null } | null) {
  return Boolean(a && a.status === "teste" && !testeValidoDe(a));
}

/** Teste vencido é exibido como "Vencida" até a rotina automática regularizar o registro. */
function statusEfetivo(a: { status: StatusAssinatura; teste_fim: string | null } | null) {
  if (!a) return null;
  return testeExpiradoDe(a) ? ("vencida" as StatusAssinatura) : a.status;
}

function rotuloPlano(a: Assinante["assinatura"]) {
  if (!a) return "—";
  if (testeExpiradoDe(a)) return "Sem plano";
  return testeValidoDe(a) ? "Teste Premium" : planoLabel[a.plano];
}

function PlanoBadge({ assinatura }: { assinatura: Assinante["assinatura"] }) {
  if (!assinatura) return <span>—</span>;
  const plano = assinatura.plano;
  const testeValido = testeValidoDe(assinatura);
  const expirado = testeExpiradoDe(assinatura);

  const Icon = expirado
    ? ShieldAlert
    : testeValido || plano === "premium"
      ? Crown
      : plano === "profissional"
        ? Briefcase
        : Award;
  const cor = expirado
    ? "border-muted-foreground/30 dark:border-muted-foreground/50 bg-muted/5 dark:bg-muted/10 text-muted-foreground"
    : testeValido || plano === "premium"
      ? "border-amber-500/50 bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-500 border-amber-300 dark:border-amber-500/50"
      : "border-emerald-500/50 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-500 border-emerald-300 dark:border-emerald-500/50";

  return (
    <Badge variant="outline" className={cn("gap-1 font-medium", cor)}>
      <Icon className="h-3 w-3" />
      {rotuloPlano(assinatura)}
    </Badge>
  );
}


function StatusBadge({ status }: { status: StatusAssinatura | null }) {
  if (!status) return <span className="text-xs text-muted-foreground">—</span>;

  const config: Record<StatusAssinatura, { cor: string; label: string; icon: any }> = {
    ativa: { cor: "border-emerald-300 dark:border-emerald-500/50 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-500", label: "Ativa", icon: CheckCircle },
    teste: { cor: "border-emerald-300 dark:border-emerald-500/50 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-500", label: "Teste", icon: FlaskConical },
    vencida: { cor: "border-destructive/30 dark:border-destructive/50 bg-destructive/5 dark:bg-destructive/10 text-destructive", label: "Vencida", icon: ShieldAlert },
    suspensa: { cor: "border-amber-300 dark:border-amber-500/50 bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-500", label: "Suspensa", icon: PauseCircle },
    cancelada: { cor: "border-muted-foreground/30 dark:border-muted-foreground/50 bg-muted/5 dark:bg-muted/10 text-muted-foreground", label: "Cancelada", icon: ArchiveRestore },
  };

  const c = config[status] || { cor: "bg-muted", label: status, icon: CheckCircle };
  const Icon = c.icon;

  return (
    <Badge variant="outline" className={cn("gap-1 font-medium", c.cor)}>
      <Icon className="h-3 w-3" />
      {c.label}
    </Badge>
  );
}

function AssinantesPage() {
  const { contexto, isSuperAdmin, isLoading: carregandoAcesso, falhou, recarregar } = useAcesso();
  const navigate = useNavigate();

  useEffect(() => {
    if (carregandoAcesso || falhou || !contexto) return;
    // Só expulsa quando o contexto carregou de fato e o usuário não é admin.
    if (!isSuperAdmin) {
      toast.error("Área exclusiva do administrador geral.");
      void navigate({ to: "/", replace: true });
    }
  }, [carregandoAcesso, contexto, falhou, isSuperAdmin, navigate]);

  if (carregandoAcesso) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Falha técnica ao carregar o contexto não é "acesso negado".
  if (falhou || !contexto) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground" />
        <h1 className="text-xl font-bold">Não foi possível verificar seu acesso</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Houve uma falha ao consultar seus dados de acesso. Tente novamente.
        </p>
        <Button variant="outline" onClick={() => void recarregar()}>
          Tentar novamente
        </Button>
      </div>
    );
  }


  if (!isSuperAdmin) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
        <ShieldAlert className="h-10 w-10 text-destructive" />
        <h1 className="text-xl font-bold">Acesso restrito</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Esta área é exclusiva do administrador geral do sistema. Redirecionando…
        </p>
      </div>
    );
  }

  return <Painel />;
}

function Painel() {
  const qc = useQueryClient();
  const listar = useServerFn(listarAssinantes);
  const criar = useServerFn(criarAssinante);
  const editar = useServerFn(editarAssinante);
  const executarAcao = useServerFn(acaoAssinatura);
  const detalhar = useServerFn(detalharAssinante);
  const arquivar = useServerFn(arquivarAssinante);
  const pagar = useServerFn(registrarPagamento);
  const resumir = useServerFn(resumoAssinaturas);

  const [busca, setBusca] = useState("");
  const [filtroPlano, setFiltroPlano] = useState<"todos" | Plano>("todos");
  const [filtroStatus, setFiltroStatus] = useState<"todos" | StatusAssinatura>("todos");
  const [verArquivados, setVerArquivados] = useState(false);
  const [novoAberto, setNovoAberto] = useState(false);
  const [detalheId, setDetalheId] = useState<string | null>(null);
  const [pagamentoOrg, setPagamentoOrg] = useState<Assinante | null>(null);
  const [arquivarAlvo, setArquivarAlvo] = useState<Assinante | null>(null);
  const [confirmacao, setConfirmacao] = useState<{
    org: string;
    acao: "ativar" | "suspender" | "cancelar" | "renovar";
    texto: string;
  } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["assinantes"],
    queryFn: () => listar() as Promise<Assinante[]>,
  });

  const resumoQuery = useQuery({
    queryKey: ["assinantes-resumo"],
    queryFn: () => resumir() as Promise<any>,
  });
  const resumo = resumoQuery.data;

  const lista = data ?? [];

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return lista.filter((o) => {
      if (verArquivados ? !o.arquivada_em : Boolean(o.arquivada_em)) return false;
      const plano = o.assinatura?.plano ?? null;
      const status = o.assinatura?.status ?? null;
      if (filtroPlano !== "todos" && plano !== filtroPlano) return false;
      if (filtroStatus !== "todos" && status !== filtroStatus) return false;
      if (!termo) return true;
      return [o.nome, o.responsavel, o.telefone, o.email]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(termo));
    });
  }, [lista, busca, filtroPlano, filtroStatus, verArquivados]);

  const invalidar = () => {
    qc.invalidateQueries({ queryKey: ["assinantes"] });
    qc.invalidateQueries({ queryKey: ["assinantes-resumo"] });
    qc.invalidateQueries({ queryKey: ["assinante-detalhe"] });
  };

  const mAcao = useMutation({
    mutationFn: (v: { organization_id: string; acao: string; meses?: number }) =>
      executarAcao({ data: v as never }),
    onSuccess: () => {
      toast.success("Assinatura atualizada.");
      invalidar();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const mArquivar = useMutation({
    mutationFn: (v: { organization_id: string; arquivar: boolean }) =>
      arquivar({ data: v as never }),
    onSuccess: (_r, v) => {
      toast.success(v.arquivar ? "Assinante arquivado." : "Assinante restaurado.");
      invalidar();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const detalheQuery = useQuery({
    queryKey: ["assinante-detalhe", detalheId],
    enabled: Boolean(detalheId),
    queryFn: () => detalhar({ data: { organization_id: detalheId! } }) as Promise<any>,
  });



  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-primary/10 text-primary shadow-sm dark:border-primary/50 dark:bg-primary/20 dark:text-primary dark:shadow-lg dark:shadow-primary/20">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Controle de Assinantes</h1>
            <p className="text-sm text-muted-foreground">Oficinas que utilizam o sistema, planos e vencimentos.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setNovoAberto(true)} className="h-9 gap-2 bg-primary font-semibold text-white hover:bg-primary-dark">
            <Plus className="h-4 w-4" /> Nova oficina
          </Button>
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Resumo do negócio</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Card className="border-border bg-card shadow-sm dark:border-primary/30 dark:bg-primary/10 dark:shadow-lg dark:shadow-primary/10">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
              <CardTitle className="text-xs font-medium">Assinantes</CardTitle>
              <Building2 className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{resumo?.total ?? 0}</p>
              <p className="text-[10px] text-muted-foreground mt-1">Total de estabelecimentos</p>
            </CardContent>
          </Card>
          <Card className="border-border bg-card shadow-sm dark:border-primary/30 dark:bg-primary/10 dark:shadow-lg dark:shadow-primary/10">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
              <CardTitle className="text-xs font-medium text-primary">Ativos</CardTitle>
              <CheckCircle className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-2xl font-bold text-primary">{resumo?.ativas ?? 0}</p>
              <p className="text-[10px] text-muted-foreground mt-1">Assinaturas vigentes</p>
            </CardContent>
          </Card>
          <Card className="border-border bg-card shadow-sm dark:border-primary/30 dark:bg-primary/10 dark:shadow-lg dark:shadow-primary/10">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
              <CardTitle className="text-xs font-medium text-primary">Teste</CardTitle>
              <FlaskConical className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-2xl font-bold text-primary">{resumo?.teste ?? 0}</p>
              <p className="text-[10px] text-muted-foreground mt-1">Período experimental</p>
            </CardContent>
          </Card>
          <Card className="border-border bg-card shadow-sm dark:border-primary/30 dark:bg-primary/10 dark:shadow-lg dark:shadow-primary/10">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
              <CardTitle className="text-xs font-medium text-destructive">Vencidos</CardTitle>
              <ShieldAlert className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-2xl font-bold text-destructive">{resumo?.vencidas ?? 0}</p>
              <p className="text-[10px] text-muted-foreground mt-1">Pagamento pendente</p>
            </CardContent>
          </Card>
          <Card className="border-border bg-card shadow-sm dark:border-primary/30 dark:bg-primary/10 dark:shadow-lg dark:shadow-primary/10">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
              <CardTitle className="text-xs font-medium text-amber-500">Suspensos</CardTitle>
              <PauseCircle className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-2xl font-bold text-amber-500">{resumo?.suspensas ?? 0}</p>
              <p className="text-[10px] text-muted-foreground mt-1">Acesso bloqueado</p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Financeiro</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card className="border-border bg-card shadow-sm dark:border-primary/30 dark:bg-primary/10 dark:shadow-lg dark:shadow-primary/10">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
              <CardTitle className="text-xs font-medium">Receita deste mês</CardTitle>
              <Wallet className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="flex flex-col gap-1">
                <p className="text-2xl font-bold text-primary">
                  {moeda(Number(resumo?.receita_mes ?? 0))}
                </p>
                <p className="text-xs text-muted-foreground">
                  {resumo?.pagamentos_mes
                    ? `${resumo.pagamentos_mes} pagamento(s) registrado(s) neste mês.`
                    : "Nenhum pagamento registrado neste mês."}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border bg-card shadow-sm dark:border-primary/30 dark:bg-primary/10 dark:shadow-lg dark:shadow-primary/10">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
              <CardTitle className="text-xs font-medium">Previsão próximo mês</CardTitle>
              <TrendingUp className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="flex flex-col gap-1">
                <p className="text-2xl font-bold text-primary">
                  {moeda(Number(resumo?.previsao_proximo_mes ?? 0))}
                </p>
                <p className="text-xs text-muted-foreground">
                  Só assinaturas ativas. Em atraso:{" "}
                  <span className="font-medium text-destructive">
                    {moeda(Number(resumo?.em_atraso_valor ?? 0))}
                  </span>{" "}
                  ({resumo?.em_atraso_qtd ?? 0}).
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Assinantes por plano</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(resumo?.por_plano ?? []).map((p: any) => {
            const plano = p.plano as Plano;
            const Icon = plano === "premium" ? Crown : plano === "profissional" ? Briefcase : Award;
            const cor = plano === "premium" ? "text-amber-500" : "text-primary";
            return (
              <Card key={p.plano} className="border-border bg-card shadow-sm dark:border-emerald-900/30 dark:bg-emerald-950/20 dark:shadow-lg dark:shadow-emerald-950/20">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
                  <CardTitle className="text-xs font-medium">{planoLabel[plano]}</CardTitle>
                  <Icon className={cn("h-4 w-4", cor)} />
                </CardHeader>
                <CardContent className="p-4 pt-0">
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{p.ativos} ativos</p>
                  <p className="text-xs text-slate-500 dark:text-muted-foreground">{p.teste} em teste</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>


      <Card className="border-slate-200 bg-white shadow-sm dark:border-emerald-900/30 dark:bg-emerald-950/20 dark:shadow-lg dark:shadow-emerald-950/20 overflow-hidden">
        <CardHeader className="p-4 border-b border-slate-100 bg-slate-50 dark:border-emerald-900/20 dark:bg-emerald-950/30">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-muted-foreground" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por oficina, responsável, telefone ou e-mail"
                className="h-9 pl-9 bg-white text-slate-900 border-slate-200 focus-visible:ring-primary dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-white dark:focus-visible:ring-emerald-500"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={filtroPlano}
                onValueChange={(v) => setFiltroPlano(v as typeof filtroPlano)}
              >
                <SelectTrigger className="h-9 w-[150px] bg-white text-slate-900 border-slate-200 focus:ring-primary dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-white dark:focus:ring-emerald-500">
                  <SelectValue placeholder="Plano" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os planos</SelectItem>
                  {PLANOS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {planoLabel[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={filtroStatus}
                onValueChange={(v) => setFiltroStatus(v as typeof filtroStatus)}
              >
                <SelectTrigger className="h-9 w-[150px] bg-white text-slate-900 border-slate-200 focus:ring-primary dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-white dark:focus:ring-emerald-500">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os status</SelectItem>
                  {STATUS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {statusLabel[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <label className="flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-600 transition-colors hover:bg-slate-50 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-muted-foreground dark:hover:bg-emerald-950/40">
                <Switch
                  checked={verArquivados}
                  onCheckedChange={setVerArquivados}
                  className="scale-75"
                />
                Arquivados {resumo?.arquivados ? `(${resumo.arquivados})` : ""}
              </label>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : filtrados.length === 0 ? (
            <EmptyState
              icon={Building2}
              titulo="Nenhuma oficina encontrada"
              descricao={
                verArquivados
                  ? "Nenhum assinante arquivado até o momento."
                  : "Ajuste a busca ou os filtros para ver os assinantes."
              }
            />
          ) : (
            <>
              {/* Desktop */}
              <div className="hidden md:block">
                <ResponsiveTable>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Oficina</TableHead>
                        <TableHead>Responsável</TableHead>
                        <TableHead>Telefone</TableHead>
                        <TableHead>Plano</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Valor</TableHead>
                        <TableHead>Vencimento</TableHead>
                        <TableHead>Cadastro</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtrados.map((o) => (
                        <TableRow key={o.id}>
                          <TableCell
                            className="cursor-pointer group"
                            onClick={() => setDetalheId(o.id)}
                          >
                            <div className="flex items-center gap-2">
                              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20 group-hover:bg-primary group-hover:text-white dark:bg-emerald-950/30 dark:text-emerald-500 dark:border-emerald-900/50 dark:group-hover:bg-emerald-500 dark:group-hover:text-white transition-colors">
                                <Building2 className="h-4 w-4" />
                              </div>
                              <span className="font-semibold text-slate-900 dark:text-white">{o.nome}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{o.responsavel ?? "—"}</TableCell>
                          <TableCell className="text-muted-foreground">{o.telefone ?? "—"}</TableCell>
                          <TableCell>
                            <PlanoBadge assinatura={o.assinatura} />
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={statusEfetivo(o.assinatura)} />
                          </TableCell>
                          <TableCell className="text-right font-medium text-slate-900 dark:text-white">
                            {moeda(Number(o.assinatura?.valor_mensal ?? 0))}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {dataBr(o.assinatura?.data_vencimento)}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs">{dataBr(o.created_at)}</TableCell>
                          <TableCell>
                            <div className="flex items-center justify-end gap-1.5">
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="outline"
                                      size="icon"
                                      className="h-8 w-8 rounded-lg border-border bg-background text-primary hover:bg-primary hover:text-white dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-500 dark:hover:bg-emerald-500 dark:hover:text-white transition-colors"
                                      onClick={() => setPagamentoOrg(o)}
                                    >
                                      <Wallet className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Registrar pagamento</TooltipContent>
                                </Tooltip>

                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="outline"
                                      size="icon"
                                      className="h-8 w-8 rounded-lg border-border bg-background text-primary hover:bg-primary hover:text-white dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-500 dark:hover:bg-emerald-500 dark:hover:text-white transition-colors"
                                      onClick={() => setDetalheId(o.id)}
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Editar assinante</TooltipContent>
                                </Tooltip>

                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="outline"
                                      size="icon"
                                      className={cn(
                                        "h-8 w-8 rounded-lg transition-colors",
                                        o.arquivada_em
                                          ? "border-emerald-900/50 bg-emerald-950/20 text-emerald-500 hover:bg-emerald-500 hover:text-white"
                                          : "border-red-900/50 bg-red-950/20 text-red-500 hover:bg-red-500 hover:text-white"
                                      )}
                                      onClick={() =>
                                        o.arquivada_em
                                          ? mArquivar.mutate({
                                              organization_id: o.id,
                                              arquivar: false,
                                            })
                                          : setArquivarAlvo(o)
                                      }
                                    >
                                      {o.arquivada_em ? (
                                        <ArchiveRestore className="h-4 w-4" />
                                      ) : (
                                        <Trash2 className="h-4 w-4" />
                                      )}
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    {o.arquivada_em ? "Restaurar" : "Arquivar"}
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ResponsiveTable>
              </div>

              {/* Mobile */}
              <div className="space-y-3 md:hidden">
                {filtrados.map((o) => (
                  <div
                    key={o.id}
                    className="w-full rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm group transition-all hover:border-emerald-500/30 dark:border-emerald-900/20 dark:bg-emerald-950/10"
                  >
                    <button className="w-full text-left" onClick={() => setDetalheId(o.id)}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-500 dark:border-emerald-900/50">
                            <Building2 className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 leading-tight dark:text-white">{o.nome}</p>
                            <p className="text-[10px] text-slate-500 mt-0.5 dark:text-muted-foreground">
                              {o.responsavel ?? "Sem responsável"}
                            </p>
                          </div>
                        </div>
                        <StatusBadge status={statusEfetivo(o.assinatura)} />
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-y-2 gap-x-4 text-[11px] text-muted-foreground">
                        <div className="flex flex-col">
                          <span className="text-[9px] uppercase tracking-wider text-slate-400 dark:text-muted-foreground dark:opacity-50">Plano</span>
                          <PlanoBadge assinatura={o.assinatura} />
                        </div>
                        <div className="flex flex-col text-right">
                          <span className="text-[9px] uppercase tracking-wider text-slate-400 dark:text-muted-foreground dark:opacity-50">Mensalidade</span>
                          <span className="text-slate-900 font-medium dark:text-white">
                            {moeda(Number(o.assinatura?.valor_mensal ?? 0))}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[9px] uppercase tracking-wider text-slate-400 dark:text-muted-foreground dark:opacity-50">Vencimento</span>
                          <span className="text-slate-900 dark:text-white">{dataBr(o.assinatura?.data_vencimento)}</span>
                        </div>
                        <div className="flex flex-col text-right">
                          <span className="text-[9px] uppercase tracking-wider text-slate-400 dark:text-muted-foreground dark:opacity-50">Cadastro</span>
                          <span className="text-slate-600 dark:text-muted-foreground">{dataBr(o.created_at)}</span>
                        </div>
                      </div>
                    </button>
                    <div className="mt-3 flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-emerald-900/20">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1 border-primary/20 bg-primary/5 text-primary hover:bg-primary hover:text-white text-[11px] dark:border-primary/50 dark:bg-primary/20 dark:text-primary dark:hover:bg-primary dark:hover:text-white"
                        onClick={() => setPagamentoOrg(o)}
                      >
                        <Wallet className="h-3.5 w-3.5" /> Pago
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1 border-slate-200 bg-white text-emerald-600 hover:bg-slate-50 text-[11px] dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-500 dark:hover:bg-emerald-500 dark:hover:text-white"
                        onClick={() => setDetalheId(o.id)}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Editar
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className={cn(
                          "h-8 gap-1 border-red-900/50 bg-red-950/20 text-red-500 hover:bg-red-500 hover:text-white text-[11px]",
                        )}
                        onClick={() =>
                          o.arquivada_em
                            ? mArquivar.mutate({ organization_id: o.id, arquivar: false })
                            : setArquivarAlvo(o)
                        }
                      >
                        <ArchiveRestore className="h-3.5 w-3.5" />
                        {o.arquivada_em ? "Restaurar" : "Arquivar"}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(arquivarAlvo)}
        onOpenChange={(v) => !v && setArquivarAlvo(null)}
        titulo="Remover assinante"
        descricao="Tem certeza que deseja remover este assinante? Esta ação pode afetar o acesso da empresa ao Gestor Pro. Nenhum dado é apagado — o cadastro fica arquivado e pode ser restaurado."
        confirmar="Remover"
        onConfirm={() => {
          if (arquivarAlvo) {
            mArquivar.mutate({ organization_id: arquivarAlvo.id, arquivar: true });
          }
          setArquivarAlvo(null);
        }}
      />

      <PagamentoDialog
        assinante={pagamentoOrg}
        onFechar={() => setPagamentoOrg(null)}
        onSalvar={async (valores) => {
          await pagar({ data: valores as never });
          toast.success("Pagamento registrado.");
          invalidar();
          setPagamentoOrg(null);
        }}
      />


      <NovoAssinanteDialog
        aberto={novoAberto}
        onFechar={() => setNovoAberto(false)}
        onSalvar={async (valores) => {
          await criar({ data: valores as never });
          toast.success("Oficina cadastrada.");
          invalidar();
          setNovoAberto(false);
        }}
      />

      <Dialog open={Boolean(detalheId)} onOpenChange={(v) => !v && setDetalheId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {detalheQuery.isLoading || !detalheQuery.data ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <DetalheAssinante
              dados={detalheQuery.data}
              onAcao={(acao, texto) =>
                setConfirmacao({ org: detalheId!, acao, texto })
              }
              onSalvar={async (patch) => {
                await editar({ data: { organization_id: detalheId!, ...patch } as never });
                toast.success("Dados salvos.");
                invalidar();
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(confirmacao)}
        onOpenChange={(v) => !v && setConfirmacao(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar ação</AlertDialogTitle>
            <AlertDialogDescription>{confirmacao?.texto}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!confirmacao) return;
                mAcao.mutate({
                  organization_id: confirmacao.org,
                  acao: confirmacao.acao,
                  meses: 1,
                });
                setConfirmacao(null);
              }}
            >
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DetalheAssinante({
  dados,
  onAcao,
  onSalvar,
}: {
  dados: any;
  onAcao: (acao: "ativar" | "suspender" | "cancelar" | "renovar", texto: string) => void;
  onSalvar: (patch: Record<string, unknown>) => Promise<void>;
}) {
  const org = dados.org ?? {};
  const sub = dados.assinatura ?? {};
  const [plano, setPlano] = useState<Plano>(sub.plano ?? "basico");
  const [valor, setValor] = useState(moedaParaCampo(sub.valor_mensal ?? 0));
  const [vencimento, setVencimento] = useState(sub.data_vencimento ?? "");
  const [telefone, setTelefone] = useState(org.telefone ?? "");
  const [responsavel, setResponsavel] = useState(org.responsavel ?? "");
  const [observacoes, setObservacoes] = useState(sub.observacoes ?? "");
  const [salvando, setSalvando] = useState(false);

  return (
    <div className="space-y-6">
      <DialogHeader>
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-600 shadow-sm dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-500 dark:shadow-lg dark:shadow-emerald-950/20">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <DialogTitle className="text-xl font-bold text-slate-900 dark:text-white">{org.nome}</DialogTitle>
            <DialogDescription className="text-xs">
              Cadastro em {dataBr(org.created_at)} · {dados.usuarios} usuário(s)
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold dark:text-muted-foreground">E-mail de Acesso</p>
          <p className="text-sm font-medium text-slate-900 dark:text-white">{org.email ?? "—"}</p>
        </div>
        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold dark:text-muted-foreground">Status da Conta</p>
          <StatusBadge status={statusEfetivo(sub)} />
        </div>
        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold dark:text-muted-foreground">Início</p>
          <p className="text-sm font-medium text-slate-900 dark:text-white">{dataBr(sub.data_inicio)}</p>
        </div>
        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold dark:text-muted-foreground">Próxima cobrança</p>
          <p className="text-sm font-medium text-slate-900 dark:text-white">{dataBr(sub.proxima_cobranca)}</p>
        </div>
        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold dark:text-muted-foreground">Pagamento</p>
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            {(sub as any).status_pagamento === "confirmado"
              ? "Confirmado"
              : (sub as any).status_pagamento === "vencido"
                ? "Vencido (carência de 3 dias)"
                : (sub as any).status_pagamento === "estornado"
                  ? "Estornado"
                  : "Pendente"}
            {(sub as any).ultimo_pagamento_em
              ? ` · último em ${dataBr((sub as any).ultimo_pagamento_em)}`
              : ""}
          </p>
        </div>
        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold dark:text-muted-foreground">Cobrança</p>
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            {(sub as any).provedor === "asaas" ? "Asaas (automática)" : "Manual"}
            {(sub as any).metodo_pagamento ? ` · ${(sub as any).metodo_pagamento}` : ""}
          </p>
        </div>
      </div>


      <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-emerald-900/20 dark:bg-emerald-950/10">
        <div className="space-y-2">
          <Label className="text-xs text-slate-400 dark:text-muted-foreground">Responsável</Label>
          <Input value={responsavel} onChange={(e) => setResponsavel(e.target.value)} className="h-9 bg-white text-slate-900 border-slate-200 dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-white" />
        </div>
        <div className="space-y-2">
          <Label className="text-xs text-slate-400 dark:text-muted-foreground">Telefone</Label>
          <Input value={telefone} onChange={(e) => setTelefone(e.target.value)} className="h-9 bg-white text-slate-900 border-slate-200 dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-white" />
        </div>
        <div className="space-y-2">
          <Label className="text-xs text-slate-400 dark:text-muted-foreground">Plano</Label>
          <Select value={plano} onValueChange={(v) => setPlano(v as Plano)}>
            <SelectTrigger className="h-9 bg-white text-slate-900 border-slate-200 dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PLANOS.map((p) => (
                <SelectItem key={p} value={p}>
                  {planoLabel[p]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-xs text-slate-400 dark:text-muted-foreground">Valor mensal (R$)</Label>
          <Input
            inputMode="decimal"
            placeholder="0,00"
            value={valor}
            onChange={(e) => setValor(mascaraMoeda(e.target.value))}
            className="h-9 bg-white text-emerald-600 border-slate-200 font-bold dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-emerald-500"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-xs text-slate-400 dark:text-muted-foreground">Vencimento</Label>
          <Input
            type="date"
            value={vencimento ?? ""}
            onChange={(e) => setVencimento(e.target.value)}
            className="h-9 bg-white text-slate-900 border-slate-200 dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-white"
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label className="text-xs text-slate-400 dark:text-muted-foreground">Observações</Label>
          <Textarea
            value={observacoes ?? ""}
            onChange={(e) => setObservacoes(e.target.value)}
            rows={2}
            className="bg-white text-slate-900 border-slate-200 resize-none dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-white"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pt-2">
        <Button
          variant="outline"
          size="sm"
          className="h-9 border-primary/20 bg-primary/5 text-primary hover:bg-primary hover:text-white dark:border-primary/50 dark:bg-primary/20 dark:text-primary dark:hover:bg-primary dark:hover:text-white"
          onClick={() => onAcao("ativar", "Deseja ativar esta assinatura?")}
        >
          <CheckCircle className="h-4 w-4 mr-2" /> Ativar
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-9 border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white dark:border-blue-900/50 dark:bg-blue-950/20 dark:text-blue-500 dark:hover:bg-blue-500 dark:hover:text-white"
          onClick={() => onAcao("renovar", "Deseja renovar por mais 1 mês?")}
        >
          <TrendingUp className="h-4 w-4 mr-2" /> Renovar
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-9 border-amber-200 bg-amber-50 text-amber-600 hover:bg-amber-600 hover:text-white dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-500 dark:hover:bg-amber-500 dark:hover:text-white"
          onClick={() => onAcao("suspender", "Tem certeza que deseja suspender esta assinatura?")}
        >
          <PauseCircle className="h-4 w-4 mr-2" /> Suspender
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-9 border-red-200 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-500 dark:hover:bg-red-500 dark:hover:text-white"
          onClick={() => onAcao("cancelar", "Tem certeza que deseja cancelar esta assinatura?")}
        >
          <ArchiveRestore className="h-4 w-4 mr-2" /> Cancelar
        </Button>
      </div>

      <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-emerald-900/20 dark:bg-emerald-950/5">
        <p className="mb-3 text-[10px] uppercase tracking-wider text-slate-400 font-bold dark:text-muted-foreground">Histórico de Atividades</p>
        {dados.historico.length === 0 ? (
          <p className="text-xs text-muted-foreground italic">Nenhuma alteração registrada.</p>
        ) : (
          <ul className="space-y-3">
            {dados.historico.map((h: any) => (
              <li key={h.id} className="text-xs text-slate-500 border-l-2 border-slate-200 pl-3 py-0.5 dark:text-muted-foreground dark:border-emerald-900/50">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {acaoLabel[h.acao] ?? h.acao}
                  </span>
                  <span className="text-[10px] opacity-70">{new Date(h.created_at).toLocaleString("pt-BR")}</span>
                </div>
                <div className="mt-1 opacity-80">
                  {h.plano_anterior && h.plano_novo && h.plano_anterior !== h.plano_novo
                    ? `Plano: ${planoLabel[h.plano_anterior as Plano]} → ${planoLabel[h.plano_novo as Plano]}`
                    : ""}
                  {h.status_anterior && h.status_novo && h.status_anterior !== h.status_novo
                    ? ` · Status: ${statusLabel[h.status_anterior as StatusAssinatura]} → ${statusLabel[h.status_novo as StatusAssinatura]}`
                    : ""}
                  {h.admin_email ? ` · Por: ${h.admin_email}` : ""}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <DialogFooter className="border-t border-slate-100 pt-4 dark:border-emerald-900/20">
        <Button
          disabled={salvando}
          className="h-9 bg-primary font-semibold text-white hover:bg-primary-dark"
          onClick={async () => {
            setSalvando(true);
            try {
              await onSalvar({
                responsavel,
                telefone,
                plano,
                valor_mensal: parseMoeda(valor),
                data_vencimento: vencimento || null,
                observacoes,
              });
            } catch (e) {
              toast.error((e as Error).message);
            } finally {
              setSalvando(false);
            }
          }}
        >
          {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar alterações"}
        </Button>
      </DialogFooter>
    </div>
  );
}

function NovoAssinanteDialog({
  aberto,
  onFechar,
  onSalvar,
}: {
  aberto: boolean;
  onFechar: () => void;
  onSalvar: (v: Record<string, unknown>) => Promise<void>;
}) {
  const [nome, setNome] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [plano, setPlano] = useState<Plano>("basico");
  const [status, setStatus] = useState<StatusAssinatura>("teste");
  const [valor, setValor] = useState("0");
  const [vencimento, setVencimento] = useState("");
  const [salvando, setSalvando] = useState(false);

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-emerald-900/30 bg-navy-950 text-white sm:max-w-xl">
        <DialogHeader className="border-b border-emerald-900/20 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-primary">
              <Plus className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-white">Nova oficina assinante</DialogTitle>
              <DialogDescription className="text-emerald-500/60 text-xs">Cadastre a oficina e a assinatura inicial.</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2 mt-4 rounded-xl border border-emerald-900/20 bg-emerald-950/10 p-4">
          <div className="space-y-2 sm:col-span-2">
            <Label className="text-xs text-muted-foreground">Nome da oficina</Label>
            <Input value={nome} onChange={(e) => setNome(e.target.value)} className="h-9 bg-emerald-950/20 border-emerald-900/50" />
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Responsável</Label>
            <Input value={responsavel} onChange={(e) => setResponsavel(e.target.value)} className="h-9 bg-emerald-950/20 border-emerald-900/50" />
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Telefone</Label>
            <Input value={telefone} onChange={(e) => setTelefone(e.target.value)} className="h-9 bg-emerald-950/20 border-emerald-900/50" />
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">E-mail</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} className="h-9 bg-emerald-950/20 border-emerald-900/50" />
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">CNPJ (opcional)</Label>
            <Input
              inputMode="numeric"
              placeholder="00.000.000/0000-00"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              className="h-9 bg-emerald-950/20 border-emerald-900/50"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Plano</Label>
            <Select value={plano} onValueChange={(v) => setPlano(v as Plano)}>
              <SelectTrigger className="h-9 bg-emerald-950/20 border-emerald-900/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PLANOS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {planoLabel[p]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as StatusAssinatura)}>
              <SelectTrigger className="h-9 bg-emerald-950/20 border-emerald-900/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {statusLabel[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Valor mensal (R$)</Label>
            <Input inputMode="decimal" placeholder="0,00" value={valor} onChange={(e) => setValor(mascaraMoeda(e.target.value))} className="h-9 bg-emerald-950/20 border-emerald-900/50 text-emerald-500 font-bold" />
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Vencimento</Label>
            <Input type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} className="h-9 bg-emerald-950/20 border-emerald-900/50" />
          </div>
        </div>
        <DialogFooter className="border-t border-emerald-900/20 pt-4">
          <Button
            variant="outline"
            className="h-9 border-emerald-900/50 bg-emerald-950/20 text-emerald-500 hover:bg-emerald-500 hover:text-white"
            onClick={onFechar}
          >
            Cancelar
          </Button>
          <Button
            disabled={salvando || nome.trim().length < 2}
            className="h-9 bg-primary font-semibold text-white hover:bg-primary-dark"
            onClick={async () => {
              setSalvando(true);
              try {
                await onSalvar({
                  nome: nome.trim(),
                  responsavel: responsavel.trim() || null,
                  telefone: telefone.trim() || null,
                  email: email.trim() || null,
                  cnpj: cnpj.trim() || null,
                  plano,
                  status,
                  valor_mensal: parseMoeda(valor),
                  data_vencimento: vencimento || null,
                });
                setNome("");
                setResponsavel("");
                setTelefone("");
                setEmail("");
                setCnpj("");
                setValor(moedaParaCampo(0));
                setVencimento("");
              } catch (e) {
                toast.error((e as Error).message);
              } finally {
                setSalvando(false);
              }
            }}
          >
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cadastrar oficina"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PagamentoDialog({
  assinante,
  onFechar,
  onSalvar,
}: {
  assinante: Assinante | null;
  onFechar: () => void;
  onSalvar: (v: Record<string, unknown>) => Promise<void>;
}) {
  const hoje = new Date().toISOString().slice(0, 10);
  const [valor, setValor] = useState("");
  const [data, setData] = useState(hoje);
  const [forma, setForma] = useState("");
  const [observacao, setObservacao] = useState("");
  const [salvando, setSalvando] = useState(false);

  return (
    <Dialog
      open={Boolean(assinante)}
      onOpenChange={(v) => {
        if (!v) onFechar();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto border-emerald-900/30 bg-navy-950 text-white sm:max-w-md">
        <DialogHeader className="border-b border-emerald-900/20 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-primary">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-white">Registrar pagamento</DialogTitle>
              <DialogDescription className="text-emerald-500/60 text-xs">
                {assinante?.nome} · receita do mês do pagamento.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2 mt-4 rounded-xl border border-emerald-900/20 bg-emerald-950/10 p-4">
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Valor recebido (R$)</Label>
            <Input
              inputMode="decimal"
              value={valor}
              placeholder={moedaParaCampo(assinante?.assinatura?.valor_mensal ?? 0)}
              onChange={(e) => setValor(mascaraMoeda(e.target.value))}
              className="h-9 bg-emerald-950/20 border-emerald-900/50 text-emerald-500 font-bold"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Data do pagamento</Label>
            <Input type="date" value={data} onChange={(e) => setData(e.target.value)} className="h-9 bg-emerald-950/20 border-emerald-900/50" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label className="text-xs text-muted-foreground">Forma (opcional)</Label>
            <Input
              value={forma}
              placeholder="Pix, cartão, boleto…"
              onChange={(e) => setForma(e.target.value)}
              className="h-9 bg-emerald-950/20 border-emerald-900/50"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label className="text-xs text-muted-foreground">Observação (opcional)</Label>
            <Textarea
              rows={2}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              className="bg-emerald-950/20 border-emerald-900/50 resize-none"
            />
          </div>
        </div>
        <DialogFooter className="border-t border-emerald-900/20 pt-4">
          <Button
            variant="outline"
            className="h-9 border-emerald-900/50 bg-emerald-950/20 text-emerald-500 hover:bg-emerald-500 hover:text-white"
            onClick={onFechar}
          >
            Cancelar
          </Button>
          <Button
            disabled={salvando || !assinante || !valor.trim() || !data}
            className="h-9 bg-primary font-semibold text-white hover:bg-primary-dark"
            onClick={async () => {
              setSalvando(true);
              try {
                await onSalvar({
                  organization_id: assinante!.id,
                  valor: parseMoeda(valor),
                  data_pagamento: data,
                  forma: forma.trim() || null,
                  observacao: observacao.trim() || null,
                });
                setValor("");
                setForma("");
                setObservacao("");
                setData(hoje);
              } catch (e) {
                toast.error((e as Error).message);
              } finally {
                setSalvando(false);
              }
            }}
          >
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : "Registrar pagamento"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
