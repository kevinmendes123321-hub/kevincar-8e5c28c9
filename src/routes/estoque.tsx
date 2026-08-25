import { createFileRoute } from "@tanstack/react-router";
import { RecursoGate } from "@/components/recurso-gate";
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDownUp,
  History,
  Package,
  Pencil,
  Plus,
  Trash2,
  Search,
  Droplet,
  Battery,
  Lightbulb,
  Fan,
  Disc,
  Zap,
  Wrench,
  Settings,
  Fuel,
  Cpu,
  Unplug,
  Box,
  Coins,
  ShieldCheck,
  TrendingUp,
  ScanBarcode,
} from "lucide-react";


import { PageHeader } from "@/components/page-header";
import { ProdutoForm } from "@/components/produto-form";
import { EntradaRapidaDialog } from "@/components/entrada-rapida-dialog";
import { EstoqueMovimentoDialog } from "@/components/estoque-movimento-dialog";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { brl } from "@/lib/utils";
import { useAcesso } from "@/hooks/use-acesso";
import { useOrganizacao } from "@/lib/servicos-catalogo";

import {
  estoqueBaixo,
  qtdFmt,
  ROTULO_MOVIMENTACAO,
  useMovimentacoes,
  useProdutos,
  type Produto,
} from "@/lib/estoque";
import { excluirOuInativarProduto } from "@/lib/estoque.functions";

export const Route = createFileRoute("/estoque")({
  head: () => ({
    meta: [
      { title: "Estoque | Gestor Pro" },
      {
        name: "description",
        content:
          "Controle de peças e produtos: saldo, estoque mínimo, entradas, ajustes e baixa automática pelas ordens de serviço.",
      },
      { property: "og:title", content: "Estoque | Gestor Pro" },
      {
        property: "og:description",
        content: "Peças e produtos com saldo, histórico e baixa automática nas ordens de serviço.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RecursoGate feature="estoque">
      <EstoquePage />
    </RecursoGate>
  ),
});

function EstoquePage() {
  const qc = useQueryClient();
  const { pode } = useAcesso();
  const podeFinanceiro = pode("financeiro.ver");
  const { data: produtos = [], isLoading } = useProdutos(false);
  const { data: org } = useOrganizacao();
  const excluir = useServerFn(excluirOuInativarProduto);

  const getIconeProduto = (nome: string, categoria: string | null) => {
    const texto = `${nome} ${categoria ?? ""}`.toLowerCase();
    
    if (texto.includes("óleo") || texto.includes("lubrificante") || texto.includes("fluido") || texto.includes("líquido")) return Droplet;
    if (texto.includes("bateria") || texto.includes("acumulador")) return Battery;
    if (texto.includes("lâmpada") || texto.includes("led") || texto.includes("iluminação")) return Lightbulb;
    if (texto.includes("farol") || texto.includes("lanterna")) return Zap;
    if (texto.includes("filtro")) return Fan;
    if (texto.includes("pneu") || texto.includes("roda") || texto.includes("aro") || texto.includes("pastilha") || texto.includes("disco") || texto.includes("freio")) return Disc;
    if (texto.includes("vela") || texto.includes("ignição") || texto.includes("bobina")) return Zap;
    if (texto.includes("correia") || texto.includes("tensor") || texto.includes("rolamento")) return Settings;
    if (texto.includes("alternador") || texto.includes("motor de partida") || texto.includes("gerador")) return Zap;
    if (texto.includes("fusível") || texto.includes("relé") || texto.includes("disjuntor")) return Unplug;
    if (texto.includes("sensor") || texto.includes("atuador") || texto.includes("módulo") || texto.includes("central")) return Cpu;
    if (texto.includes("bomba") || texto.includes("combustível") || texto.includes("injeção") || texto.includes("bico")) return Fuel;
    if (texto.includes("ferramenta") || texto.includes("chave") || texto.includes("alicat")) return Wrench;
    if (texto.includes("elétrica") || texto.includes("fio") || texto.includes("cabo") || texto.includes("chicote")) return Zap;
    if (texto.includes("mecânica") || texto.includes("suspensão") || texto.includes("amortecedor") || texto.includes("buch")) return Settings;
    
    return Package;
  };


  const [busca, setBusca] = useState("");
  const [soBaixo, setSoBaixo] = useState(false);
  const [soAtivos, setSoAtivos] = useState(true);
  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState<Produto | null>(null);
  const [entradaRapida, setEntradaRapida] = useState(false);
  const [codigoNovo, setCodigoNovo] = useState<string | null>(null);
  const [movimento, setMovimento] = useState<{ produto: Produto; tipo: "entrada" | "ajuste" } | null>(
    null,
  );
  const [historicoDe, setHistoricoDe] = useState<Produto | null>(null);
  const { data: movimentacoes = [] } = useMovimentacoes(historicoDe?.id ?? null);

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return produtos.filter((p) => {
      if (soAtivos && !p.ativo) return false;
      if (soBaixo && !estoqueBaixo(p)) return false;
      if (!termo) return true;
      return (
        p.nome.toLowerCase().includes(termo) ||
        (p.sku ?? "").toLowerCase().includes(termo) ||
        (p.codigo_barras ?? "").toLowerCase().includes(termo) ||
        (p.categoria ?? "").toLowerCase().includes(termo)
      );
    });
  }, [produtos, busca, soBaixo, soAtivos]);

  const totais = useMemo(() => {
    const ativos = produtos.filter((p) => p.ativo);
    return {
      itens: ativos.length,
      baixo: ativos.filter(estoqueBaixo).length,
      valor: ativos.reduce((s, p) => s + Number(p.quantidade) * Number(p.preco_custo), 0),
    };
  }, [produtos]);

  const remover = useMutation({
    mutationFn: async (p: Produto) => excluir({ data: { produtoId: p.id } }),
    onSuccess: (r) => {
      toast.success(
        r.acao === "excluido"
          ? "Produto excluído"
          : "Produto inativado — ele tem histórico e não pode ser excluído",
      );
      qc.invalidateQueries({ queryKey: ["produtos"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Estoque"
        subtitle="Peças e produtos com saldo, mínimo e baixa automática pelas ordens de serviço"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              className="border-success/30 text-success hover:bg-success/10 font-semibold rounded-lg"
              onClick={() => setEntradaRapida(true)}
            >
              <ScanBarcode className="h-4 w-4 mr-1" /> Entrada
            </Button>
            <Button
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg"
              onClick={() => {
                setEditando(null);
                setCodigoNovo(null);
                setFormAberto(true);
              }}
            >
              <Plus className="h-4 w-4 mr-1" /> Novo produto
            </Button>
          </div>
        }
      />


      <div className={`grid gap-4 ${podeFinanceiro ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <Card className="border-border bg-card shadow-sm rounded-2xl overflow-hidden">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
              <Package className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[13px] text-muted-foreground font-medium">Produtos ativos</p>
              <p className="text-2xl font-bold text-foreground leading-tight">{totais.itens}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-sm rounded-2xl overflow-hidden">
          <CardContent className="p-4 flex items-center gap-4">
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${totais.baixo > 0 ? "bg-amber-500/10 text-amber-500 border-amber-500/20" : "bg-primary/10 text-primary border-primary/20"}`}>
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[13px] text-muted-foreground font-medium">Estoque baixo</p>
              <p className="text-2xl font-bold text-foreground leading-tight">{totais.baixo}</p>
            </div>
          </CardContent>
        </Card>

        {podeFinanceiro && (
          <Card className="border-border bg-card shadow-sm rounded-2xl overflow-hidden">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                <Coins className="h-6 w-6" />
              </div>
              <div>
                <p className="text-[13px] text-muted-foreground font-medium">Valor em estoque (custo)</p>
                <p className="text-2xl font-bold text-foreground leading-tight">{brl(totais.valor)}</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <Card className="border-border bg-card shadow-sm rounded-xl overflow-hidden">
        <CardHeader className="p-4 border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
              <Input
                className="pl-9 bg-muted/20 border-border focus-visible:ring-primary h-10 rounded-lg dark:bg-card dark:border-primary/10"
                placeholder="Buscar por nome, SKU, código de barras ou categoria"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant={soBaixo ? "default" : "outline"}
                size="sm"
                className={`rounded-lg h-9 gap-2 ${soBaixo ? "bg-primary" : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40 dark:border-primary/10 dark:bg-transparent"}`}
                onClick={() => setSoBaixo((v) => !v)}
              >
                <AlertTriangle className="h-4 w-4" /> 
                <span className="hidden sm:inline">Estoque baixo</span>
              </Button>
              <Button
                variant={soAtivos ? "default" : "outline"}
                size="sm"
                className={`rounded-lg h-9 ${soAtivos ? "bg-primary" : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40 dark:border-primary/10 dark:bg-transparent"}`}
                onClick={() => setSoAtivos((v) => !v)}
              >
                Somente ativos
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-10 text-center text-sm text-muted-foreground">Carregando...</div>
          ) : lista.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center text-muted-foreground">
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/5">
                <Package className="h-8 w-8 text-primary/40" />
              </div>
              <p className="text-sm">Nenhum produto encontrado.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              {/* Desktop View */}
              <Table className="hidden md:table">
                <TableHeader>
                  <TableRow className="border-b border-primary/10 hover:bg-transparent">
                    <TableHead className="px-4 py-4 text-[13px] font-semibold text-muted-foreground uppercase">Produto</TableHead>
                    <TableHead className="px-4 py-4 text-[13px] font-semibold text-muted-foreground uppercase">Categoria</TableHead>
                    <TableHead className="px-4 py-4 text-[13px] font-semibold text-muted-foreground uppercase text-right">Saldo</TableHead>
                    <TableHead className="px-4 py-4 text-[13px] font-semibold text-muted-foreground uppercase text-right">Mínimo</TableHead>
                    {podeFinanceiro && <TableHead className="px-4 py-4 text-[13px] font-semibold text-muted-foreground uppercase text-right">Custo</TableHead>}
                    {podeFinanceiro && <TableHead className="px-4 py-4 text-[13px] font-semibold text-muted-foreground uppercase text-right">Venda</TableHead>}
                    <TableHead className="px-4 py-4 text-[13px] font-semibold text-muted-foreground uppercase text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-primary/5">
                  {lista.map((p) => {
                    const Icone = getIconeProduto(p.nome, p.categoria);
                    const isBaixo = estoqueBaixo(p);
                    return (
                      <TableRow key={p.id} className="group hover:bg-primary/5 transition-colors duration-200">
                        <TableCell className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-primary border border-primary/20">
                              <Icone className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-[15px] text-foreground leading-tight">{p.nome}</div>
                              <div className="text-[12px] text-muted-foreground">
                                {p.sku ? `SKU ${p.sku}` : "—"}
                                {!p.ativo && <span className="ml-1.5 text-amber-500/80 font-medium">· inativo</span>}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-3">
                          <Badge variant="outline" className="font-medium bg-primary/5 text-muted-foreground border-primary/10 rounded-md">
                            {p.categoria ?? "Geral"}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-right">
                          <span className={`text-[14px] font-bold ${isBaixo ? "text-amber-500" : "text-primary"}`}>
                            {qtdFmt(p.quantidade)}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-right text-[14px] text-muted-foreground font-medium">
                          {qtdFmt(p.estoque_minimo)}
                        </TableCell>
                        {podeFinanceiro && (
                          <TableCell className="px-4 py-3 text-right text-[14px] font-medium text-foreground">
                            {brl(p.preco_custo)}
                          </TableCell>
                        )}
                        {podeFinanceiro && (
                          <TableCell className="px-4 py-3 text-right text-[14px] font-medium text-foreground">
                            {brl(p.preco_venda)}
                          </TableCell>
                        )}
                        <TableCell className="px-4 py-3">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-8 w-8 border-primary/10 bg-transparent text-primary hover:bg-primary/10"
                              title="Adicionar estoque"
                              onClick={() => setMovimento({ produto: p, tipo: "entrada" })}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-8 w-8 border-primary/10 bg-transparent text-primary hover:bg-primary/10"
                              title="Movimentar estoque"
                              onClick={() => setMovimento({ produto: p, tipo: "ajuste" })}
                            >
                              <ArrowDownUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-8 w-8 border-primary/10 bg-transparent text-primary hover:bg-primary/10"
                              title="Histórico"
                              onClick={() => setHistoricoDe(p)}
                            >
                              <History className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-8 w-8 border-primary/10 bg-transparent text-muted-foreground"
                              title="Editar"
                              onClick={() => {
                                setEditando(p);
                                setFormAberto(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-8 w-8 border-destructive/20 bg-transparent text-destructive hover:bg-destructive/10"
                              title="Excluir"
                              onClick={() => remover.mutate(p)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {/* Mobile View */}
              <div className="md:hidden divide-y divide-primary/5">
                {lista.map((p) => {
                  const Icone = getIconeProduto(p.nome, p.categoria);
                  const isBaixo = estoqueBaixo(p);
                  return (
                    <div key={p.id} className="p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-primary border border-primary/20">
                          <Icone className="h-6 w-6" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-[16px] text-foreground">{p.nome}</div>
                          <div className="text-[13px] text-muted-foreground">{p.sku ? `SKU ${p.sku}` : "sem SKU"}</div>
                          <Badge variant="outline" className="mt-1 bg-primary/5 text-muted-foreground border-primary/10">
                            {p.categoria ?? "Geral"}
                          </Badge>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground text-[11px] uppercase font-bold tracking-tight">Saldo / Mínimo</p>
                          <p className="font-bold">
                            <span className={isBaixo ? "text-amber-500" : "text-primary"}>{qtdFmt(p.quantidade)}</span>
                            <span className="text-muted-foreground font-normal mx-1">/</span>
                            <span className="text-muted-foreground">{qtdFmt(p.estoque_minimo)}</span>
                          </p>
                        </div>
                        {podeFinanceiro && (
                          <div>
                            <p className="text-muted-foreground text-[11px] uppercase font-bold tracking-tight">Custo / Venda</p>
                            <p className="font-bold text-foreground">
                              {brl(p.preco_custo)}
                              <span className="text-muted-foreground font-normal mx-1">/</span>
                              {brl(p.preco_venda)}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex gap-1.5 pt-1">
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-10 flex-1 border-primary/10 bg-transparent text-primary"
                          onClick={() => setMovimento({ produto: p, tipo: "entrada" })}
                        >
                          <Plus className="h-5 w-5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-10 flex-1 border-primary/10 bg-transparent text-primary"
                          onClick={() => setMovimento({ produto: p, tipo: "ajuste" })}
                        >
                          <ArrowDownUp className="h-5 w-5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-10 flex-1 border-primary/10 bg-transparent text-primary"
                          onClick={() => setHistoricoDe(p)}
                        >
                          <History className="h-5 w-5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-10 flex-1 border-primary/10 bg-transparent text-muted-foreground"
                          onClick={() => {
                            setEditando(p);
                            setFormAberto(true);
                          }}
                        >
                          <Pencil className="h-5 w-5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-10 flex-1 border-destructive/20 bg-transparent text-destructive"
                          onClick={() => remover.mutate(p)}
                        >
                          <Trash2 className="h-5 w-5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>


      <ProdutoForm
        aberto={formAberto}
        onOpenChange={(v) => {
          setFormAberto(v);
          if (!v) setCodigoNovo(null);
        }}
        produto={editando}
        tipoNegocio={org?.tipo_negocio ?? null}
        produtos={produtos}
        codigoInicial={codigoNovo}
        onEntradaProduto={(p) => setMovimento({ produto: p, tipo: "entrada" })}
      />

      <EntradaRapidaDialog
        aberto={entradaRapida}
        onOpenChange={setEntradaRapida}
        onCadastrarNovo={(codigo) => {
          setEditando(null);
          setCodigoNovo(codigo);
          setFormAberto(true);
        }}
      />


      <EstoqueMovimentoDialog
        produto={movimento?.produto ?? null}
        tipo={movimento?.tipo ?? "entrada"}
        onOpenChange={(v) => !v && setMovimento(null)}
      />

      <Dialog open={Boolean(historicoDe)} onOpenChange={(v) => !v && setHistoricoDe(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Histórico de estoque</DialogTitle>
            <DialogDescription>{historicoDe?.nome}</DialogDescription>
          </DialogHeader>
          {movimentacoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma movimentação ainda.</p>
          ) : (
            <ul className="space-y-2">
              {movimentacoes.map((m) => (
                <li key={m.id} className="rounded-lg border p-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{ROTULO_MOVIMENTACAO[m.tipo]}</span>
                    <span
                      className={
                        m.tipo === "saida_os" ? "text-destructive" : "text-success"
                      }
                    >
                      {m.tipo === "saida_os" ? "-" : "+"}
                      {qtdFmt(m.quantidade)}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(m.created_at).toLocaleString("pt-BR")} · saldo{" "}
                    {qtdFmt(m.saldo_apos)}
                    {m.motivo ? ` · ${m.motivo}` : ""}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
