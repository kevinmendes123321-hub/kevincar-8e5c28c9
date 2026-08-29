import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RecursoGate } from "@/components/recurso-gate";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Phone, Plus, ShieldCheck, ShieldOff, Pencil, Users, User, Clipboard, UserX, UserPlus, Search } from "lucide-react";
import { toast } from "sonner";

import { brl, cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  FuncionarioFormDialog,
  type FuncionarioForm,
  type FuncionarioRow,
} from "@/components/funcionario-form";
import { useAcesso } from "@/hooks/use-acesso";
import { supabase } from "@/integrations/supabase/client";
import { normalizarTelefone } from "@/lib/telefone";
import { funcoesSugeridas, rotuloEquipe, rotuloPapel } from "@/lib/equipe";
import { listarMembrosOrg, type MembroOrg } from "@/lib/equipe.functions";
import { DarAcessoDialog, type DarAcessoDados } from "@/components/dar-acesso-dialog";
import {
  cancelarConvite,
  convidarFuncionario,
  definirAcessoMembro,
  listarAcessos,
  removerAcesso,
  reenviarConvite,
  type PainelAcessos,
} from "@/lib/convites.functions";
import { STATUS_RECEITA } from "@/lib/financeiro";

export const Route = createFileRoute("/mecanicos")({
  head: () => ({
    meta: [
      { title: "Equipe | Gestor Pro" },
      { name: "description", content: "Cadastro da equipe, funções e responsáveis pelas ordens de serviço." },
      { property: "og:title", content: "Equipe | Gestor Pro" },
      { property: "og:description", content: "Cadastro da equipe e responsáveis pelas ordens de serviço." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RecursoGate feature="equipe">
      <EquipePage />
    </RecursoGate>
  ),
});


function EquipePage() {
  const { contexto, pode } = useAcesso();
  const rotulos = rotuloEquipe(contexto?.organizacao_segmento ?? null);
  const funcoes = funcoesSugeridas(contexto?.organizacao_segmento ?? null);
  const podeGerenciar = pode("funcionarios.gerenciar");

  const qc = useQueryClient();
  const [busca, setBusca] = useState("");
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<FuncionarioRow | null>(null);
  const [acessoAberto, setAcessoAberto] = useState(false);
  const [acessoAlvo, setAcessoAlvo] = useState<FuncionarioRow | null>(null);

  const orgId = (contexto as any)?.organization_id as string | null | undefined;

  const { data: funcionarios = [], isLoading } = useQuery({
    enabled: !!orgId,
    queryKey: ["funcionarios", orgId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("funcionarios")
        .select("id, nome, funcao, telefone, email, ativo, user_id, created_at")
        .eq("organization_id", orgId!)
        .order("ativo", { ascending: false })
        .order("nome");
      if (error) throw error;
      return (data ?? []) as FuncionarioRow[];
    },
  });


  const carregarMembros = useServerFn(listarMembrosOrg);
  const { data: membros = [] } = useQuery({
    queryKey: ["membros-org"],
    queryFn: () => carregarMembros() as Promise<MembroOrg[]>,
    enabled: podeGerenciar,
    retry: false,
  });

  const carregarAcessos = useServerFn(listarAcessos);
  const { data: painel } = useQuery({
    queryKey: ["painel-acessos"],
    queryFn: () => carregarAcessos() as Promise<PainelAcessos>,
    enabled: podeGerenciar,
    retry: false,
  });

  const limite = painel?.limite ?? 1;
  const ocupacao = painel?.ocupacao ?? 0;
  const acimaDoLimite = painel?.acima_do_limite ?? false;
  const convites = painel?.convites ?? [];

  const atualizarAcessos = () => {
    void qc.invalidateQueries({ queryKey: ["painel-acessos"] });
    void qc.invalidateQueries({ queryKey: ["membros-org"] });
    void qc.invalidateQueries({ queryKey: ["funcionarios"] });
  };

  const convidar = useMutation({
    mutationFn: (dados: DarAcessoDados) => convidarFn({ data: dados }),
    onSuccess: () => {
      toast.success("Convite enviado por e-mail.");
      setAcessoAberto(false);
      setAcessoAlvo(null);
      atualizarAcessos();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const convidarFn = useServerFn(convidarFuncionario);

  const alternarAcesso = useMutation({
    mutationFn: (v: { user_id: string; ativo: boolean }) => definirAcessoFn({ data: v }),
    onSuccess: () => {
      toast.success("Acesso atualizado.");
      atualizarAcessos();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const definirAcessoFn = useServerFn(definirAcessoMembro);

  const removerAcessoMut = useMutation({
    mutationFn: (user_id: string) => removerAcessoFn({ data: { user_id } }),
    onSuccess: () => {
      toast.success("Acesso removido. O funcionário e as OS foram preservados.");
      atualizarAcessos();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const removerAcessoFn = useServerFn(removerAcesso);

  const reenviar = useMutation({
    mutationFn: (convite_id: string) => reenviarFn({ data: { convite_id } }),
    onSuccess: () => toast.success("Convite reenviado."),
    onError: (e: Error) => toast.error(e.message),
  });
  const reenviarFn = useServerFn(reenviarConvite);

  const cancelar = useMutation({
    mutationFn: (convite_id: string) => cancelarFn({ data: { convite_id } }),
    onSuccess: () => {
      toast.success("Convite cancelado.");
      atualizarAcessos();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const cancelarFn = useServerFn(cancelarConvite);

  const podeFinanceiro = pode("financeiro.ver");
  const { data: osPorResponsavel = new Map<string, { qtd: number; total: number }>() } = useQuery({
    enabled: podeFinanceiro && !!orgId,
    queryKey: ["os-por-responsavel", orgId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lancamentos")
        .select("responsavel_id, valor, valor_scanner, status")
        .eq("organization_id", orgId!)
        .not("responsavel_id", "is", null);
      if (error) throw error;

      const mapa = new Map<string, { qtd: number; total: number }>();
      for (const l of (data ?? []) as {
        responsavel_id: string;
        valor: number;
        valor_scanner: number;
        status: string;
      }[]) {
        if (!STATUS_RECEITA.includes(l.status as never)) continue;
        const atual = mapa.get(l.responsavel_id) ?? { qtd: 0, total: 0 };
        atual.qtd += 1;
        atual.total += Number(l.valor ?? 0) + Number(l.valor_scanner ?? 0);
        mapa.set(l.responsavel_id, atual);
      }
      return mapa;
    },
  });

  const papelPorUser = useMemo(
    () => new Map(membros.map((m) => [m.user_id, m.role])),
    [membros],
  );

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return funcionarios.filter((f) => {
      if (!mostrarInativos && !f.ativo) return false;
      if (!termo) return true;
      return (
        f.nome.toLowerCase().includes(termo) ||
        (f.funcao ?? "").toLowerCase().includes(termo)
      );
    });
  }, [funcionarios, busca, mostrarInativos]);

  const salvar = useMutation({
    mutationFn: async (dados: FuncionarioForm) => {
      const payload = {
        nome: dados.nome.trim(),
        funcao: dados.funcao.trim() || null,
        telefone: normalizarTelefone(dados.telefone),
        email: dados.email.trim() || null,
        ativo: dados.ativo,
        user_id: dados.comAcesso ? dados.user_id : null,
      };
      if (editando) {
        const { error } = await supabase
          .from("funcionarios")
          .update(payload)
          .eq("id", editando.id);
        if (error) throw error;
      } else {
        // organization_id é preenchido pelo trigger set_org_id
        const { error } = await supabase.from("funcionarios").insert(payload as never);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editando ? "Cadastro atualizado." : "Funcionário cadastrado.");
      setAberto(false);
      setEditando(null);
      void qc.invalidateQueries({ queryKey: ["funcionarios"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const alternarAtivo = useMutation({
    mutationFn: async (f: FuncionarioRow) => {
      const { error } = await supabase
        .from("funcionarios")
        .update({ ativo: !f.ativo })
        .eq("id", f.id);
      if (error) throw error;
      return !f.ativo;
    },
    onSuccess: (ativo) => {
      toast.success(ativo ? "Funcionário reativado." : "Funcionário inativado.");
      void qc.invalidateQueries({ queryKey: ["funcionarios"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const vinculados = funcionarios
    .map((f) => f.user_id)
    .filter((v): v is string => Boolean(v));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{rotulos.titulo}</h1>
            <p className="text-sm text-muted-foreground">
              Equipe da oficina, funções e responsáveis pelas ordens de serviço.
            </p>
          </div>
        </div>
        {podeGerenciar && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="border-primary/20 bg-primary/5 hover:bg-primary/10 text-primary dark:border-border dark:bg-muted/5 dark:hover:bg-muted/10"
              onClick={() => {
                setAcessoAlvo(null);
                setAcessoAberto(true);
              }}
            >
              <ShieldCheck className="mr-2 h-4 w-4" />
              Novo com acesso
            </Button>
            <Button
              className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg shadow-lg shadow-primary/20"
              onClick={() => {
                setEditando(null);
                setAberto(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Novo {rotulos.singular.toLowerCase()}
            </Button>
          </div>
        )}
      </div>

      {podeGerenciar && painel && (
        <Card className={cn(
          "overflow-hidden border-border bg-card/30 backdrop-blur-sm rounded-2xl dark:border-border dark:bg-card/50",
          acimaDoLimite && "border-destructive/50"
        )}>
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary">
                  <Users className="h-5 w-5" />
                </div>
                <p className="font-semibold text-foreground">
                  Acessos ao sistema: <span className="text-primary font-bold">{ocupacao} de {limite}</span> do plano
                </p>
              </div>
              <Badge 
                variant={acimaDoLimite ? "destructive" : "secondary"}
                className={acimaDoLimite ? "" : "bg-primary/10 text-primary border-primary/20 dark:bg-primary/20 dark:text-primary dark:border-primary/30"}
              >
                {acimaDoLimite ? "Acima do limite" : "Dentro do limite"}
              </Badge>
            </div>
            
            {acimaDoLimite && (
              <div className="rounded-lg bg-destructive/10 p-3 border border-destructive/20">
                <p className="text-xs text-destructive leading-relaxed">
                  Sua oficina tem mais acessos ativos do que o plano permite. Nada foi apagado:
                  escolha quais acessos permanecem ativos ou faça upgrade do plano.
                </p>
              </div>
            )}

            <div className="grid gap-2">
              {painel.membros.map((m) => (
                <div
                  key={m.user_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 p-3 transition-colors hover:bg-muted/40 dark:border-border dark:bg-muted/5 dark:hover:bg-muted/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 border border-primary/20 text-primary shrink-0">
                      <User className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{m.email ?? m.user_id.slice(0, 8)}</p>
                      <p className="text-xs text-muted-foreground">
                        {rotuloPapel(m.role)} · <span className={m.ativo ? "text-primary font-medium" : "text-amber-600 font-medium"}>{m.ativo ? "Ativo" : "Suspenso"}</span>
                      </p>
                    </div>
                  </div>
                  {m.role !== "owner" && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant={m.ativo ? "ghost" : "default"}
                        className={cn(
                          m.ativo ? "text-amber-600 hover:text-amber-700 hover:bg-amber-500/10" : "bg-primary hover:bg-primary/90 text-primary-foreground"
                        )}
                        disabled={alternarAcesso.isPending}
                        onClick={() =>
                          alternarAcesso.mutate({ user_id: m.user_id, ativo: !m.ativo })
                        }
                      >
                        {m.ativo ? "Suspender" : "Reativar"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        disabled={removerAcessoMut.isPending}
                        onClick={() => removerAcessoMut.mutate(m.user_id)}
                      >
                        Remover acesso
                      </Button>
                    </div>
                  )}
                </div>
              ))}
              {convites.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-muted/10 p-3 dark:border-border dark:bg-muted/5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted/30 border border-border text-muted-foreground shrink-0 dark:bg-muted/10 dark:border-border dark:text-muted-foreground/50">
                      <User className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-muted-foreground">{c.email}</p>
                      <p className="text-xs text-muted-foreground/60">
                        Convite pendente · {rotuloPapel(c.role)}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      className="text-primary hover:bg-primary/10"
                      onClick={() => reenviar.mutate(c.id)}
                    >
                      Reenviar
                    </Button>
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => cancelar.mutate(c.id)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou função"
            className="pl-9 border-border bg-card/50 focus-visible:ring-primary dark:border-border dark:bg-muted/5 dark:focus-visible:ring-primary"
          />
        </div>
        <Button
          variant={mostrarInativos ? "default" : "outline"}
          size="sm"
          onClick={() => setMostrarInativos((v) => !v)}
          className={cn(
            "rounded-lg",
            mostrarInativos ? "bg-primary hover:bg-primary/90" : "border-border bg-card/50 hover:bg-muted dark:border-border dark:hover:bg-muted/50"
          )}
        >
          {mostrarInativos ? "Ocultar inativos" : "Mostrar inativos"}
        </Button>
      </div>


      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : lista.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nenhum funcionário cadastrado ainda.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((f) => {
            const stats = osPorResponsavel.get(f.id);
            const papel = f.user_id ? rotuloPapel(papelPorUser.get(f.user_id)) : null;
            return (
              <Card 
                key={f.id} 
                className={`overflow-hidden border-border bg-card/50 backdrop-blur-sm rounded-2xl transition-all hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 ${f.ativo ? "" : "opacity-70 grayscale-[0.5]"}`}
              >
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary shrink-0">
                        <User className="h-6 w-6" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-lg text-foreground leading-tight">{f.nome}</p>
                        <p className="truncate text-sm text-primary/80 font-medium">
                          {f.funcao ?? "Sem função definida"}
                        </p>
                      </div>
                    </div>
                    <Badge 
                      variant={f.ativo ? "default" : "secondary"}
                      className={f.ativo ? "bg-primary hover:bg-primary rounded-full text-[10px] px-2 py-0" : "rounded-full text-[10px] px-2 py-0"}
                    >
                      {f.ativo ? "ATIVO" : "INATIVO"}
                    </Badge>
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                      {f.telefone && (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <Phone className="h-3.5 w-3.5 text-primary/70" /> {f.telefone}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        {f.user_id ? (
                          <>
                            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                            <span className="text-primary font-medium">Com acesso</span>
                            {papel ? <span className="text-muted-foreground/60">({papel})</span> : ""}
                          </>
                        ) : (
                          <>
                            <ShieldOff className="h-3.5 w-3.5 text-amber-500/70" /> 
                            <span className="text-amber-500/70">Sem acesso</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 rounded-lg bg-primary/5 p-2 border border-primary/10 dark:bg-muted/10 dark:border-border">
                      <Clipboard className="h-3.5 w-3.5 text-primary/70" />
                      <p className="text-xs font-medium text-foreground">
                        {stats
                          ? `${stats.qtd} OS · ${brl(stats.total)}`
                          : "Nenhuma OS atribuída"}
                      </p>
                    </div>
                  </div>

                  {podeGerenciar && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 bg-muted/20 border-border hover:bg-muted/40 text-xs h-8 dark:bg-muted/5 dark:border-border dark:hover:bg-muted/10"
                        onClick={() => {
                          setEditando(f);
                          setAberto(true);
                        }}
                      >
                        <Pencil className="mr-1.5 h-3 w-3 text-primary" /> Editar
                      </Button>
                      
                      <Button
                        size="sm"
                        variant={f.ativo ? "ghost" : "secondary"}
                        className={`flex-1 text-xs h-8 ${f.ativo ? "text-muted-foreground hover:text-destructive hover:bg-destructive/10" : "bg-primary hover:bg-primary/90 text-primary-foreground"}`}
                        onClick={() => alternarAtivo.mutate(f)}
                      >
                        <UserX className="mr-1.5 h-3 w-3" />
                        {f.ativo ? "Inativar" : "Reativar"}
                      </Button>

                      {!f.user_id && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="w-full bg-primary/10 border border-primary/20 hover:bg-primary/20 text-primary text-xs h-8 mt-1 dark:bg-muted/10 dark:border-border dark:text-muted-foreground dark:hover:bg-muted/20"
                          onClick={() => {
                            setAcessoAlvo(f);
                            setAcessoAberto(true);
                          }}
                        >
                          <ShieldCheck className="mr-1.5 h-3 w-3" /> Dar acesso
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <FuncionarioFormDialog
        aberto={aberto}
        onOpenChange={(v) => {
          setAberto(v);
          if (!v) setEditando(null);
        }}
        editando={editando}
        funcoes={funcoes}
        singular={rotulos.singular}
        membros={membros}
        membrosJaVinculados={vinculados}
        salvando={salvar.isPending}
        onSalvar={(dados) => salvar.mutate(dados)}
      />

      <DarAcessoDialog
        aberto={acessoAberto}
        onOpenChange={(v) => {
          setAcessoAberto(v);
          if (!v) setAcessoAlvo(null);
        }}
        funcionario={
          acessoAlvo
            ? {
                id: acessoAlvo.id,
                nome: acessoAlvo.nome,
                email: acessoAlvo.email,
                funcao: acessoAlvo.funcao,
              }
            : null
        }
        funcoes={funcoes}
        enviando={convidar.isPending}
        limite={limite}
        ocupacao={ocupacao}
        onEnviar={(dados) => convidar.mutate(dados)}
      />
    </div>
  );
}
