import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Save, Trash2, Clock, Calendar as CalendarIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useAcesso } from "@/hooks/use-acesso";
import {
  CHAVE_EXPEDIENTE,
  DIAS_SEMANA,
  emMinutos,
  expedienteSugerido,
  useExpediente,
  type PeriodoExpediente,
} from "@/lib/expediente";

type Linha = { inicio: string; fim: string };
type EstadoDia = { aberto: boolean; periodos: Linha[] };

const DIA_FECHADO: EstadoDia = { aberto: false, periodos: [{ inicio: "08:00", fim: "18:00" }] };

function montarEstado(periodos: PeriodoExpediente[]): Record<number, EstadoDia> {
  const base = periodos.length ? periodos : expedienteSugerido();
  const estado: Record<number, EstadoDia> = {};
  for (const dia of DIAS_SEMANA) {
    const doDia = base
      .filter((p) => p.dia_semana === dia.valor && p.ativo)
      .sort((a, b) => emMinutos(a.inicio) - emMinutos(b.inicio))
      .map((p) => ({ inicio: p.inicio, fim: p.fim }));
    estado[dia.valor] = doDia.length
      ? { aberto: true, periodos: doDia }
      : { ...DIA_FECHADO, periodos: [{ inicio: "08:00", fim: "18:00" }] };
  }
  return estado;
}

export function ExpedienteCard() {
  const qc = useQueryClient();
  const { temRecurso, pode } = useAcesso();
  const liberado = temRecurso("agenda");
  const podeEditar = pode("configuracoes.editar") || pode("os.criar");

  const { data: periodos = [], isLoading } = useExpediente(liberado);
  const [estado, setEstado] = useState<Record<number, EstadoDia>>(() => montarEstado([]));
  const [salvando, setSalvando] = useState(false);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    if (isLoading || carregado || !liberado) return;
    setEstado(montarEstado(periodos));
    setCarregado(true);
  }, [isLoading, carregado, liberado, periodos]);

  const semConfiguracao = useMemo(() => periodos.length === 0, [periodos]);

  function atualizarDia(dia: number, muda: Partial<EstadoDia>) {
    setEstado((e) => ({ ...e, [dia]: { ...(e[dia] ?? DIA_FECHADO), ...muda } }));
  }

  function atualizarLinha(dia: number, indice: number, campo: keyof Linha, valor: string) {
    setEstado((e) => {
      const atual = e[dia] ?? DIA_FECHADO;
      const linhas = atual.periodos.map((l, i) => (i === indice ? { ...l, [campo]: valor } : l));
      return { ...e, [dia]: { ...atual, periodos: linhas } };
    });
  }

  function adicionarPeriodo(dia: number) {
    setEstado((e) => {
      const atual = e[dia] ?? DIA_FECHADO;
      return {
        ...e,
        [dia]: { ...atual, periodos: [...atual.periodos, { inicio: "14:00", fim: "18:00" }] },
      };
    });
  }

  function removerPeriodo(dia: number, indice: number) {
    setEstado((e) => {
      const atual = e[dia] ?? DIA_FECHADO;
      if (atual.periodos.length <= 1) return e;
      return {
        ...e,
        [dia]: { ...atual, periodos: atual.periodos.filter((_, i) => i !== indice) },
      };
    });
  }

  async function salvar() {
    const novos: { dia_semana: number; inicio: string; fim: string; ativo: boolean }[] = [];
    for (const dia of DIAS_SEMANA) {
      const atual = estado[dia.valor];
      if (!atual?.aberto) continue;
      for (const linha of atual.periodos) {
        if (!linha.inicio || !linha.fim) {
          toast.error(`Preencha os horários de ${dia.nome}.`);
          return;
        }
        if (emMinutos(linha.fim) <= emMinutos(linha.inicio)) {
          toast.error(`Em ${dia.nome}, o horário final precisa ser maior que o inicial.`);
          return;
        }
        novos.push({
          dia_semana: dia.valor,
          inicio: linha.inicio,
          fim: linha.fim,
          ativo: true,
        });
      }
    }

    setSalvando(true);
    try {
      const { error: erroLimpeza } = await supabase
        .from("expediente")
        .delete()
        .gte("dia_semana", 0);
      if (erroLimpeza) throw erroLimpeza;

      if (novos.length) {
        // organization_id vem do gatilho set_org_id no banco
        const { error } = await supabase
          .from("expediente")
          .insert(novos as unknown as never);
        if (error) throw error;
      }
      await qc.invalidateQueries({ queryKey: CHAVE_EXPEDIENTE });
      toast.success("Horário de funcionamento salvo");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar os horários");
    } finally {
      setSalvando(false);
    }
  }

  if (!liberado) return null;

  return (
    <Card className="border-border bg-card dark:border-emerald-900/20 dark:bg-card/50 backdrop-blur-sm rounded-2xl overflow-hidden shadow-sm">
      <CardHeader className="border-b border-border dark:border-emerald-900/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary dark:bg-emerald-950/50 dark:border-emerald-900/50 dark:text-emerald-500">
            <Clock className="h-5 w-5" />
          </div>
          <CardTitle className="text-base font-bold">Horário de funcionamento</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-0">
        <div className="p-5 pb-2">
          <p className="text-sm text-slate-900 dark:text-muted-foreground leading-relaxed font-medium">
            Defina os dias e horários de atendimento. Para ter intervalo, use dois períodos no mesmo
            dia (por exemplo 08:00–12:00 e 14:00–18:00).
            {semConfiguracao && " A sugestão abaixo só é gravada quando você salvar."}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-y border-border bg-muted/30 dark:border-emerald-900/10 dark:bg-emerald-950/20">
                <th className="px-5 py-3 text-xs font-bold text-slate-900 dark:text-muted-foreground uppercase tracking-wider">Dia da semana</th>
                <th className="px-5 py-3 text-xs font-bold text-slate-900 dark:text-muted-foreground uppercase tracking-wider">Status</th>
                <th className="px-5 py-3 text-xs font-bold text-slate-900 dark:text-muted-foreground uppercase tracking-wider">Intervalos de atendimento</th>
                <th className="px-5 py-3 text-xs font-bold text-slate-900 dark:text-muted-foreground uppercase tracking-wider text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border dark:divide-emerald-900/10">
              {DIAS_SEMANA.map((dia) => {
                const atual = estado[dia.valor] ?? DIA_FECHADO;
                return (
                  <tr key={dia.valor} className="group hover:bg-muted/50 dark:hover:bg-emerald-950/5 transition-colors">
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <CalendarIcon className="h-3.5 w-3.5 text-emerald-600/70 dark:text-emerald-500/70" />
                        <span className="font-semibold text-sm text-foreground">{dia.nome}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border",
                          atual.aberto 
                            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" 
                            : "bg-muted border-transparent text-muted-foreground"
                        )}>
                          <div className={cn("h-1.5 w-1.5 rounded-full", atual.aberto ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                          {atual.aberto ? "ABERTO" : "FECHADO"}
                        </div>
                        <Switch
                          checked={atual.aberto}
                          disabled={!podeEditar}
                          onCheckedChange={(v) => atualizarDia(dia.valor, { aberto: v })}
                          aria-label={`${dia.nome} aberto`}
                          className="data-[state=checked]:bg-primary scale-75"
                        />
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {atual.aberto ? (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                          {atual.periodos.map((linha, i) => (
                            <div key={i} className="flex items-center gap-2 flex-wrap">
                              <Input
                                type="time"
                                className="w-[92px] h-8 text-xs px-2 border-slate-200 bg-white dark:border-emerald-900/30 dark:bg-emerald-950/20 text-slate-900 dark:text-foreground focus-visible:ring-emerald-500"
                                value={linha.inicio}
                                disabled={!podeEditar}
                                onChange={(e) => atualizarLinha(dia.valor, i, "inicio", e.target.value)}
                              />
                              <span className="text-[10px] font-bold text-slate-700 dark:text-muted-foreground uppercase">às</span>
                              <Input
                                type="time"
                                className="w-[92px] h-8 text-xs px-2 border-slate-200 bg-white dark:border-emerald-900/30 dark:bg-emerald-950/20 text-slate-900 dark:text-foreground focus-visible:ring-emerald-500"
                                value={linha.fim}
                                disabled={!podeEditar}
                                onChange={(e) => atualizarLinha(dia.valor, i, "fim", e.target.value)}
                              />
                              {atual.periodos.length > 1 && podeEditar && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 hover:bg-destructive/10 hover:text-destructive"
                                  onClick={() => removerPeriodo(dia.valor, i)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground/30 text-sm">—</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {atual.aberto && podeEditar && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs text-emerald-600 hover:bg-emerald-50 dark:text-emerald-500 dark:hover:bg-emerald-500/10"
                          onClick={() => adicionarPeriodo(dia.valor)}
                        >
                          <Plus className="mr-1 h-3 w-3" /> Intervalo
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="p-5 pt-2">
          {podeEditar && (
            <Button 
              type="button" 
              onClick={salvar} 
              disabled={salvando || isLoading}
              className="bg-primary hover:bg-primary-dark text-white rounded-lg px-6 font-bold"
            >
              {salvando ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Salvar horários
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
