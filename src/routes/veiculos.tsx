import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Search, Car, ScanLine, Pencil, Trash2, Wrench, Calendar, Palette, CreditCard, Eye } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useOrgAtiva } from "@/hooks/use-org-ativa";

import { LeituraPlacaDialog } from "@/components/leitura-placa-dialog";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAcesso } from "@/hooks/use-acesso";
import { completarOS, origemOS } from "@/lib/os-consulta";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { configSegmento, rotuloItem } from "@/lib/segmento-item";

type Veiculo = Tables<"veiculos">;

export const Route = createFileRoute("/veiculos")({
  head: () => ({
    meta: [
      { title: "Veículos e itens | Gestor Pro" },
      {
        name: "description",
        content:
          "Cadastro de veículos, motos, bicicletas e equipamentos atendidos, com leitura opcional de placa por foto e histórico de serviços.",
      },
      { property: "og:title", content: "Veículos e itens | Gestor Pro" },
      {
        property: "og:description",
        content: "Cadastre o que você atende: carro, moto, bicicleta ou equipamento.",
      },
    ],
  }),
  component: VeiculosPage,
});

import { brl as brlBase } from "@/lib/utils";

const dataBr = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};

function VeiculosPage() {
  const { contexto, pode } = useAcesso();
  const podeFinanceiro = pode("financeiro.ver");
  const brl = (v: number) => (podeFinanceiro ? brlBase(v) : "—");
  const cfg = configSegmento(contexto?.organizacao_segmento ?? null);

  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [detalhe, setDetalhe] = useState<Veiculo | null>(null);
  const [editando, setEditando] = useState<Veiculo | null>(null);
  const [excluindo, setExcluindo] = useState<Veiculo | null>(null);

  const { orgId, escopo, pronto } = useOrgAtiva();

  const { data: veiculos = [], refetch } = useQuery({
    enabled: pronto,
    queryKey: ["veiculos", escopo],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("veiculos")
        .select("*")
        .filter("organization_id", orgId ? "eq" : "not.is", orgId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });


  const { data: servicos = [] } = useQuery({
    queryKey: ["servicos-veiculo", detalhe?.id, detalhe?.placa, podeFinanceiro],
    enabled: Boolean(detalhe),
    queryFn: async () => {
      const filtros = [`veiculo_id.eq.${detalhe!.id}`];
      if (detalhe!.placa) filtros.push(`placa.eq.${detalhe!.placa}`);
      const { data, error } = await (supabase as any)
        .from(origemOS(podeFinanceiro))
        .select(
          podeFinanceiro
            ? "id, data, descricao, servico, valor, valor_scanner, usou_scanner, pago"
            : "id, data, descricao, servico, usou_scanner, pago",
        )
        .or(filtros.join(","))
        .order("data", { ascending: false });
      if (error) throw error;
      return completarOS((data ?? []) as any[]) as any[];
    },
  });

  const totalServicos = servicos.reduce(
    (a, s) => a + Number(s.valor ?? 0) + Number(s.valor_scanner ?? 0),
    0,
  );
  const pendenteServicos = servicos
    .filter((s) => !s.pago)
    .reduce((a, s) => a + Number(s.valor ?? 0) + Number(s.valor_scanner ?? 0), 0);

  async function excluir() {
    if (!excluindo) return;
    const { error } = await supabase.from("veiculos").delete().eq("id", excluindo.id);
    if (error) {
      toast.error("Não foi possível excluir o cadastro");
      return;
    }
    toast.success("Cadastro excluído");
    setExcluindo(null);
    setDetalhe(null);
    void refetch();
  }

  const termo = busca.trim().toLowerCase();
  const filtrados = termo
    ? veiculos.filter((v) =>
        [v.placa, v.marca, v.modelo, v.cliente, v.nome_item, v.identificador].some((c) =>
          (c ?? "").toLowerCase().includes(termo),
        ),
      )
    : veiculos;

  const infos = (v: Veiculo) => {
    const attrs = (v.atributos ?? {}) as Record<string, unknown>;
    const base: { label: string; valor: string | null }[] = [
      { label: "Marca", valor: v.marca },
      { label: "Modelo", valor: v.modelo },
      { label: "Ano", valor: v.ano ? String(v.ano) : null },
      { label: "Cor", valor: v.cor },
      { label: "Placa", valor: v.placa },
      { label: "Identificador", valor: v.identificador },
      {
        label: "Quilometragem",
        valor: v.km != null ? `${Number(v.km).toLocaleString("pt-BR")} km` : null,
      },
      { label: "Combustível", valor: v.combustivel },
      { label: "Chassi", valor: v.chassi },
      { label: "Renavam", valor: v.renavam },
      { label: "Município", valor: v.municipio },
      { label: "UF", valor: v.uf },
      { label: "Cliente", valor: v.cliente },
    ];
    for (const [k, val] of Object.entries(attrs)) {
      if (val != null && String(val).trim()) base.push({ label: k, valor: String(val) });
    }
    return base.filter((i) => i.valor);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={cfg.rotuloPlural}
        subtitle={`${veiculos.length} cadastrados`}
        actions={
          <div className="flex gap-2">
            {cfg.usaPlaca && (
              <Button
                variant="outline"
                className="bg-transparent border-primary/40 text-foreground hover:bg-primary/10 rounded-lg"
                onClick={() => {
                  setEditando(null);
                  setAberto(true);
                }}
              >
                <ScanLine className="h-4 w-4 mr-2 text-primary" /> Ler placa
              </Button>
            )}
            <Button
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg"
              onClick={() => {
                setEditando(null);
                setAberto(true);
              }}
            >
              <Plus className="h-4 w-4 mr-1" /> Novo {cfg.rotulo.toLowerCase()}
            </Button>
          </div>
        }
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
        <Input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por placa, nome, modelo ou cliente"
          className="pl-9 bg-card border-primary/10 focus-visible:ring-primary/20 focus-visible:border-primary/30 h-10 rounded-lg"
        />
      </div>

      {filtrados.length === 0 ? (
        <Card className="border-primary/5 bg-card/50">
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
              <Car className="h-6 w-6 text-primary" />
            </span>
            <p className="text-sm text-muted-foreground">
              Nenhum cadastro ainda. {cfg.usaPlaca ? 'Use "Ler placa" para cadastrar pela foto.' : ""}
            </p>
            <Button onClick={() => setAberto(true)} className="bg-primary hover:bg-primary/90">
              <Plus className="mr-2" /> Novo {cfg.rotulo.toLowerCase()}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-primary/10 bg-card/30 backdrop-blur-sm">
          {/* Desktop/Tablet Table */}
          <table className="w-full text-left hidden md:table">
            <thead>
              <tr className="border-b border-primary/10 text-[13px] font-medium text-muted-foreground uppercase tracking-wider">
                <th className="px-4 py-4 font-semibold">Veículo</th>
                <th className="px-4 py-4 font-semibold">Ano</th>
                <th className="px-4 py-4 font-semibold">Cor</th>
                <th className="px-4 py-4 font-semibold">{cfg.usaPlaca ? "Placa" : "Tipo"}</th>
                <th className="px-4 py-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-primary/5">
              {filtrados.map((v) => (
                <tr key={v.id} className="group hover:bg-primary/5 transition-colors duration-200 align-middle">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-primary border border-primary/20">
                        <Car className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[15px] text-foreground leading-tight">{rotuloItem(v)}</div>
                        <div className="text-[12px] text-muted-foreground truncate max-w-[200px]">
                          {[v.marca, v.modelo].filter(Boolean).join(" ") || "—"}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[14px] text-foreground font-medium">{v.ano ?? "—"}</td>
                  <td className="px-4 py-3 text-[14px] text-foreground font-medium">{v.cor ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-md bg-muted/50 px-2.5 py-1 text-[13px] font-bold text-foreground border border-primary/5">
                      {v.placa ?? v.tipo_item ?? "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 border-primary/20 bg-transparent text-primary hover:bg-primary/10 gap-1.5"
                        onClick={() => setDetalhe(v)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Detalhes</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 w-8 p-0 border-primary/10 bg-transparent text-muted-foreground hover:text-foreground hover:bg-primary/5"
                        onClick={() => {
                          setEditando(v);
                          setAberto(true);
                        }}
                        aria-label={`Alterar ${rotuloItem(v)}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 w-8 p-0 border-destructive/20 bg-transparent text-destructive hover:bg-destructive/10"
                        onClick={() => setExcluindo(v)}
                        aria-label={`Excluir ${rotuloItem(v)}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Mobile List View */}
          <div className="md:hidden divide-y divide-primary/5">
            {filtrados.map((v) => (
              <div key={v.id} className="p-4 space-y-3 active:bg-primary/5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-primary border border-primary/20">
                    <Car className="h-6 w-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-[16px] text-foreground">{rotuloItem(v)}</div>
                    <div className="text-[13px] text-muted-foreground">
                      {[v.marca, v.modelo].filter(Boolean).join(" ") || "—"}
                    </div>
                    <div className="mt-1 inline-flex items-center rounded-md bg-muted/50 px-2 py-0.5 text-[12px] font-bold text-foreground border border-primary/5">
                      {v.placa ?? v.tipo_item ?? "—"}
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-2 text-[13px]">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5 text-primary" />
                    <span>Ano: <span className="text-foreground font-medium">{v.ano ?? "—"}</span></span>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Palette className="h-3.5 w-3.5 text-primary" />
                    <span className="truncate">Cor: <span className="text-foreground font-medium">{v.cor ?? "—"}</span></span>
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 border-primary/20 bg-transparent text-primary hover:bg-primary/10 gap-2"
                    onClick={() => setDetalhe(v)}
                  >
                    <Eye className="h-4 w-4" />
                    <span>Detalhes</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 w-10 p-0 border-primary/10 bg-transparent text-muted-foreground"
                    onClick={() => {
                      setEditando(v);
                      setAberto(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 w-10 p-0 border-destructive/20 bg-transparent text-destructive"
                    onClick={() => setExcluindo(v)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}


      <Dialog open={Boolean(detalhe)} onOpenChange={(v) => !v && setDetalhe(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detalhe ? rotuloItem(detalhe) : ""}</DialogTitle>
            <DialogDescription>
              {[detalhe?.marca, detalhe?.modelo].filter(Boolean).join(" ") ||
                "Dados do cadastro e serviços realizados"}
            </DialogDescription>
          </DialogHeader>

          {detalhe && (
            <>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {infos(detalhe).map((i) => (
                  <div key={i.label} className="rounded-lg bg-muted p-3">
                    <dt className="text-[11px] text-muted-foreground capitalize">{i.label}</dt>
                    <dd className="text-sm font-semibold break-words">{i.valor}</dd>
                  </div>
                ))}
              </dl>

              <div className="rounded-xl border border-border p-4">
                <div className="flex flex-wrap justify-between gap-3 text-sm">
                  <span>
                    <strong>{servicos.length}</strong> serviços
                  </span>
                  <span>
                    Total: <strong>{brl(totalServicos)}</strong>
                  </span>
                  <span className={pendenteServicos > 0 ? "text-destructive" : "text-success"}>
                    Pendente: <strong>{brl(pendenteServicos)}</strong>
                  </span>
                </div>

                {servicos.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">
                    Nenhum serviço lançado para este cadastro.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2 text-sm">
                    {servicos.map((s) => (
                      <li
                        key={s.id}
                        className="flex justify-between gap-3 border-b border-border pb-2 last:border-0"
                      >
                        <span className="text-muted-foreground">
                          {dataBr(s.data)} · {s.servico || s.descricao}
                          {s.usou_scanner ? " · scanner" : ""}
                        </span>
                        <span className={s.pago ? "text-success" : "text-destructive"}>
                          {brl(Number(s.valor ?? 0) + Number(s.valor_scanner ?? 0))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <DialogFooter className="p-6 pt-0">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditando(detalhe);
                    setDetalhe(null);
                    setAberto(true);
                  }}
                >
                  <Pencil /> Alterar cadastro
                </Button>
                <Button variant="destructive" onClick={() => setExcluindo(detalhe)}>
                  <Trash2 /> Excluir
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(excluindo)} onOpenChange={(v) => !v && setExcluindo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir {excluindo ? rotuloItem(excluindo) : ""}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              O cadastro será removido. Os lançamentos de serviço continuam salvos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void excluir()}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <LeituraPlacaDialog
        open={aberto}
        onOpenChange={(v) => {
          setAberto(v);
          if (!v) setEditando(null);
        }}
        segmento={contexto?.organizacao_segmento ?? null}
        veiculoInicial={editando}
        onSalvo={() => void refetch()}
      />
    </div>
  );
}
