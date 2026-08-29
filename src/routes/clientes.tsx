import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Search, Pencil, Trash2, Users, History, EyeOff, RotateCcw, User, Phone, Mail, MapPin } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useOrgAtiva } from "@/hooks/use-org-ativa";

import { ClienteDialog, type ClienteBasico } from "@/components/cliente-dialog";
import { HistoricoCliente } from "@/components/historico-cliente";
import { PageHeader } from "@/components/page-header";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAcesso } from "@/hooks/use-acesso";
import { supabase } from "@/integrations/supabase/client";


export const Route = createFileRoute("/clientes")({
  head: () => ({
    meta: [
      { title: "Clientes | Gestor Pro" },
      {
        name: "description",
        content: "Cadastro de clientes com contatos, cidade e itens vinculados.",
      },
      { property: "og:title", content: "Clientes | Gestor Pro" },
      {
        property: "og:description",
        content: "Gerencie o cadastro de clientes e os veículos vinculados a cada um.",
      },
    ],
  }),
  component: ClientesPage,
});

type Cliente = ClienteBasico & {
  created_at: string;
  ativo: boolean;
};

function ClientesPage() {
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<Cliente | null>(null);
  const [historico, setHistorico] = useState<Cliente | null>(null);
  const [excluir, setExcluir] = useState<Cliente | null>(null);
  const [mostrarInativos, setMostrarInativos] = useState(false);

  const { contexto } = useAcesso();
  const { orgId, escopo, pronto } = useOrgAtiva();

  const { data: clientes = [], refetch, isLoading } = useQuery({
    enabled: pronto,
    queryKey: ["clientes", escopo],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select("*")
        .filter("organization_id", orgId ? "eq" : "not.is", orgId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Cliente[];
    },
  });


  const ativos = clientes.filter((c) => c.ativo !== false);
  const visiveis = mostrarInativos ? clientes : ativos;

  const termo = busca.trim().toLowerCase();
  const filtrados = termo
    ? visiveis.filter((c) =>
        [c.nome, c.telefone, c.cidade, c.email].some((v) => (v ?? "").toLowerCase().includes(termo)),
      )
    : visiveis;

  function abrirNovo() {
    setEditando(null);
    setAberto(true);
  }

  function abrirEdicao(cliente: Cliente) {
    setEditando(cliente);
    setAberto(true);
  }

  async function alternarAtivo(cliente: Cliente) {
    const novo = !(cliente.ativo !== false);
    const { error } = await supabase.from("clientes").update({ ativo: novo }).eq("id", cliente.id);
    if (error) {
      toast.error("Não foi possível atualizar o cliente.");
      return;
    }
    toast.success(novo ? "Cliente reativado." : "Cliente inativado. O histórico foi preservado.");
    void refetch();
  }

  async function tentarExcluir(cliente: Cliente) {
    const [{ count: itens }, { count: lancs }] = await Promise.all([
      supabase
        .from("veiculos")
        .select("id", { count: "exact", head: true })
        .eq("cliente_id", cliente.id),
      supabase
        .from("os_operacional" as never)
        .select("id", { count: "exact", head: true })
        .eq("cliente_id", cliente.id),
    ]);

    if ((itens ?? 0) > 0 || (lancs ?? 0) > 0) {
      toast.error(
        "Este cliente tem itens ou ordens de serviço vinculados. Use “Inativar cliente” para preservar o histórico.",
      );
      return;
    }
    setExcluir(cliente);
  }

  async function confirmarExclusao() {
    if (!excluir) return;
    const { error } = await supabase.from("clientes").delete().eq("id", excluir.id);
    setExcluir(null);
    if (error) {
      toast.error("Não foi possível excluir o cliente.");
      return;
    }
    toast.success("Cliente excluído.");
    void refetch();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes"
        subtitle={`${ativos.length} clientes ativos${
          clientes.length - ativos.length > 0 ? ` · ${clientes.length - ativos.length} inativos` : ""
        }`}
        actions={
          <Button onClick={abrirNovo} className="h-11 px-6 rounded-xl font-bold shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98]">
            <Plus className="mr-2 h-5 w-5" /> Novo cliente
          </Button>
        }
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-card shadow-sm p-4 rounded-2xl border border-border">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
          <Input
            placeholder="Buscar por nome, telefone ou cidade..."
            className="pl-10 h-11 bg-muted/20 border-border focus:ring-primary/20 transition-all rounded-xl dark:bg-background/50 dark:border-border/50"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
        <Button
          variant={mostrarInativos ? "default" : "outline"}
          size="sm"
          onClick={() => setMostrarInativos((v) => !v)}
          className="h-11 px-4 rounded-xl border-border bg-muted/20 hover:bg-muted/40 hover:text-primary transition-all dark:border-border/50 dark:hover:bg-primary/10"
        >
          {mostrarInativos ? <EyeOff className="h-4 w-4 mr-2" /> : <Users className="h-4 w-4 mr-2" />}
          {mostrarInativos ? "Ocultar inativos" : "Mostrar inativos"}
        </Button>
      </div>

      <Card className="border-border bg-card shadow-sm overflow-hidden rounded-2xl dark:border-border/50 dark:bg-card/30 dark:backdrop-blur-sm">
        <CardContent className="p-0">


          {filtrados.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-20 text-center m-4 dark:border-border/50">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/30 text-muted-foreground mb-2">
                <Users className="h-8 w-8" />
              </div>

              <p className="text-sm text-muted-foreground">
                {isLoading
                  ? "Carregando clientes..."
                  : termo
                    ? "Nenhum cliente encontrado para essa busca."
                    : "Nenhum cliente cadastrado ainda."}
              </p>
              {!isLoading && !termo && (
                <Button onClick={abrirNovo} className="h-11 px-6 rounded-xl font-bold shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98]">
                  <Plus className="mr-2 h-5 w-5" /> Cadastrar primeiro cliente
                </Button>
              )}

            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/30">
                  <TableRow className="hover:bg-transparent border-border dark:border-border/50">
                    <TableHead className="w-[300px] py-4 text-xs font-bold uppercase tracking-wider text-muted-foreground pl-6">Cliente</TableHead>
                    <TableHead className="py-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Contato</TableHead>
                    <TableHead className="hidden sm:table-cell py-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">Localização</TableHead>
                    <TableHead className="text-right py-4 text-xs font-bold uppercase tracking-wider text-muted-foreground pr-6">Ações</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                    {filtrados.map((c) => (
                      <TableRow 
                        key={c.id} 
                        className={cn(
                          "group transition-colors border-border hover:bg-primary/5 dark:border-border/50",
                          c.ativo === false ? "opacity-60 grayscale-[0.5]" : ""
                        )}
                      >
                        <TableCell className="py-4 pl-6">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                              <User className="h-5 w-5" />
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-semibold text-foreground truncate">
                                {c.nome}
                                {c.ativo === false && (
                                  <span className="ml-2 inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                                    Inativo
                                  </span>
                                )}
                              </span>
                              {c.observacoes && (
                                <span className="text-xs text-muted-foreground truncate max-w-[200px]" title={c.observacoes}>
                                  {c.observacoes}
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-4">
                          <div className="flex flex-col gap-1">
                            {c.telefone && (
                              <div className="flex items-center gap-1.5 text-sm text-foreground">
                                <Phone className="h-3.5 w-3.5 text-primary/70" />
                                {c.telefone}
                              </div>
                            )}
                            {c.email && (
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Mail className="h-3.5 w-3.5 text-primary/70" />
                                {c.email}
                              </div>
                            )}
                            {!c.telefone && !c.email && <span className="text-muted-foreground text-sm">—</span>}
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell py-4">
                          {c.cidade ? (
                            <div className="flex items-center gap-1.5 text-sm text-foreground">
                              <MapPin className="h-3.5 w-3.5 text-primary/70" />
                              {c.cidade}
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-sm">—</span>
                          )}
                        </TableCell>
                        <TableCell className="py-4 pr-6">
                          <div className="flex justify-end gap-1.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-primary/20 hover:text-primary"
                              aria-label={`Histórico de ${c.nome}`}
                              onClick={() => setHistorico(c)}
                            >
                              <History className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-warning/20 hover:text-warning"
                              aria-label={`Editar ${c.nome}`}
                              onClick={() => abrirEdicao(c)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-muted-foreground/20"
                              aria-label={
                                c.ativo === false ? `Reativar ${c.nome}` : `Inativar ${c.nome}`
                              }
                              onClick={() => void alternarAtivo(c)}
                            >
                              {c.ativo === false ? <RotateCcw className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-destructive/20 hover:text-destructive"
                              aria-label={`Excluir ${c.nome}`}
                              onClick={() => void tentarExcluir(c)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}

                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ClienteDialog
        open={aberto}
        onOpenChange={setAberto}
        cliente={editando}
        onSaved={() => void refetch()}
      />

      <HistoricoCliente cliente={historico} onOpenChange={(o) => !o && setHistorico(null)} />

      <AlertDialog open={excluir !== null} onOpenChange={(o) => !o && setExcluir(null)}>
        <AlertDialogContent className="bg-card border-border/50 rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente</AlertDialogTitle>
            <AlertDialogDescription>
              {excluir ? `Tem certeza que deseja excluir ${excluir.nome}? Essa ação não pode ser desfeita.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl border-border/50 font-semibold">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 rounded-xl px-6 font-bold"
              onClick={confirmarExclusao}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

