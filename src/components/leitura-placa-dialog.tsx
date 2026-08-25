import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Loader2, ScanLine, Save, Car, X, Info, CreditCard, User, CarFront, CalendarIcon, Palette, Fuel, Tag, MapPin, Hash, Ruler, FileText, Search, Images, ChevronDown, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ClienteDialog } from "@/components/cliente-dialog";
import { Button } from "@/components/ui/button";
import { useExpandScroll } from "@/hooks/use-expand-scroll";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { consultarPlaca, lerPlaca } from "@/lib/placa.functions";
import {
  CAMPOS_POR_TIPO,
  TIPOS_ITEM,
  configSegmento,
  normalizarOpcao,
  normalizarPlaca,
  placaOuNulo,
  type CampoItem,
  type TipoItem,
} from "@/lib/segmento-item";


export type VeiculoInicial = Tables<"veiculos">;

const COLUNAS_TEXTO = [
  "marca",
  "modelo",
  "cor",
  "combustivel",
  "categoria",
  "chassi",
  "renavam",
  "municipio",
  "uf",
  "identificador",
] as const;

type FormItem = {
  tipo_item: TipoItem;
  valores: Record<string, string>;
};

function formVazio(tipo: TipoItem): FormItem {
  const valores: Record<string, string> = {
    placa: "",
    nome_item: "",
    cliente_id: "",
    observacoes: "",
    ano: "",
    km: "",
  };
  for (const c of COLUNAS_TEXTO) valores[c] = "";
  return { tipo_item: tipo, valores };
}

function formDoVeiculo(v: VeiculoInicial): FormItem {
  const attrs = (v.atributos ?? {}) as Record<string, unknown>;
  const valores: Record<string, string> = {
    placa: v.placa ?? "",
    nome_item: v.nome_item ?? "",
    cliente_id: v.cliente_id ?? "",
    observacoes: v.observacoes ?? "",
    ano: v.ano ? String(v.ano) : "",
    km: v.km != null ? String(v.km) : "",
  };
  for (const c of COLUNAS_TEXTO) {
    valores[c] = ((v as Record<string, unknown>)[c] as string | null) ?? "";
  }
  for (const [k, val] of Object.entries(attrs)) valores[k] = val == null ? "" : String(val);
  return { tipo_item: (v.tipo_item as TipoItem) ?? "carro", valores };
}

export function LeituraPlacaDialog({
  open,
  onOpenChange,
  onSalvo,
  veiculoInicial,
  segmento,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSalvo?: () => void;
  veiculoInicial?: VeiculoInicial | null;
  segmento?: string | null;
}) {
  const cfg = configSegmento(segmento);
  const ler = useServerFn(lerPlaca);
  const consultar = useServerFn(consultarPlaca);
  const inputFoto = useRef<HTMLInputElement>(null);
  const inputGaleria = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<FormItem>(() => formVazio(cfg.tipoPadrao));
  const [lendo, setLendo] = useState(false);
  const [consultando, setConsultando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [maisAberto, setMaisAberto] = useState(false);
  const maisRef = useExpandScroll<HTMLDivElement>(maisAberto);
  const [novoCliente, setNovoCliente] = useState(false);

  const { data: clientes = [], refetch: recarregarClientes } = useQuery({
    queryKey: ["clientes-select"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select("id, nome")
        .order("nome", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const g = (k: string) => form.valores[k] ?? "";
  const set = (campo: string, valor: string) =>
    setForm((f) => ({ ...f, valores: { ...f.valores, [campo]: valor } }));
  const setVarios = (novos: Record<string, string>) =>
    setForm((f) => ({ ...f, valores: { ...f.valores, ...novos } }));

  const reset = () => setForm(formVazio(cfg.tipoPadrao));

  useEffect(() => {
    if (!open) return;
    setForm(veiculoInicial ? formDoVeiculo(veiculoInicial) : formVazio(cfg.tipoPadrao));
  }, [open, veiculoInicial, cfg.tipoPadrao]);

  async function buscarNoBanco(placaBruta: string) {
    const placa = normalizarPlaca(placaBruta);
    if (placa.length < 7 || veiculoInicial) return false;
    const { data: veiculo } = await supabase
      .from("veiculos")
      .select("*")
      .eq("placa", placa)
      .maybeSingle();

    if (veiculo) {
      setForm(formDoVeiculo(veiculo));
      toast.success("Item já cadastrado — dados carregados");
      return true;
    }
    return false;
  }

  function aplicarDados(d: Record<string, string>, manterPlaca = true) {
    const novos: Record<string, string> = {};
    if (manterPlaca && d["placa"]) novos["placa"] = normalizarPlaca(d["placa"]);
    for (const k of ["marca", "modelo", "ano", "cor", "combustivel", "categoria", "municipio", "uf"]) {
      const v = d[k];
      if (!v) continue;
      const valor = normalizarOpcao(k, v);
      if (valor) novos[k] = valor;
    }
    setVarios(novos);
    return Object.keys(novos).filter((k) => k !== "placa").length;
  }


  async function consultarNaWeb(placaBruta: string, silencioso = false) {
    // Aceita ABC-1234, "abc 1234" e Mercosul ABC1D23.
    const placa = normalizarPlaca(placaBruta);
    if (!/^[A-Z]{3}[0-9][0-9A-Z][0-9]{2}$/.test(placa)) {
      if (!silencioso) toast.error("Informe uma placa válida (padrão antigo ou Mercosul).");
      return;
    }

    if (await buscarNoBanco(placa)) return;

    const avisoManual = (motivo?: string) => {
      if (silencioso) return;
      toast.warning("Placa não localizada automaticamente, preencha os dados manualmente.", {
        description: motivo,
      });
    };

    setConsultando(true);
    try {
      const resultado = await consultar({ data: { placa } });
      if (!resultado.ok || !resultado.dados) {
        avisoManual(resultado.erro);
        return;
      }
      const preenchidos = aplicarDados(resultado.dados as unknown as Record<string, string>);
      if (preenchidos > 0) {
        toast.success("Dados encontrados — confira antes de salvar");
      } else {
        avisoManual();
      }
    } catch (e) {
      console.error(e);
      avisoManual();
    } finally {
      setConsultando(false);
    }
  }


  async function aoEscolherFoto(file: File) {
    setLendo(true);
    try {
      const imagem = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Falha ao ler a imagem"));
        reader.readAsDataURL(file);
      });

      const resultado = await ler({ data: { imagem } });
      if (!resultado.ok || !resultado.dados) {
        toast.error(resultado.erro ?? "Não foi possível ler a placa");
        return;
      }
      const d = resultado.dados;
      const placa = normalizarPlaca(d.placa);
      const novos: Record<string, string> = { placa };
      const mapa: Record<string, string | undefined> = {
        marca: d.marca,
        modelo: d.modelo,
        ano: d.ano,
        cor: d.cor,
        combustivel: d.combustivel,
        categoria: d.categoria,
        chassi: d.chassi,
        renavam: d.renavam,
        municipio: d.municipio,
        uf: d.uf,
      };
      for (const [k, v] of Object.entries(mapa)) {
        if (!v) continue;
        const valor = normalizarOpcao(k, v);
        if (valor) novos[k] = valor;
      }

      setVarios(novos);
      toast.success(`Placa lida: ${placa}`);
      const jaExiste = await buscarNoBanco(placa);
      if (!jaExiste) await consultarNaWeb(placa, true);
    } catch (e) {
      console.error(e);
      toast.error("Não foi possível ler a placa");
    } finally {
      setLendo(false);
      if (inputFoto.current) inputFoto.current.value = "";
    }
  }

  async function salvar() {
    const tipo = form.tipo_item;
    const campos = CAMPOS_POR_TIPO[tipo];
    const kmTexto = g("km").trim();
    const km = kmTexto ? Number(kmTexto.replace(",", ".")) : null;
    if (km != null && (Number.isNaN(km) || km < 0)) {
      toast.error("Quilometragem inválida");
      return;
    }

    const temIdentificacao =
      g("placa").trim() ||
      g("nome_item").trim() ||
      g("marca").trim() ||
      g("modelo").trim() ||
      g("identificador").trim();
    if (!temIdentificacao) {
      toast.error("Informe ao menos placa, nome, marca, modelo ou identificador");
      return;
    }

    const atributos: Record<string, string> = {};
    for (const c of campos) {
      if (c.atributo && g(c.key).trim()) atributos[c.key] = g(c.key).trim();
    }

    const clienteId = g("cliente_id");
    const payload: Record<string, unknown> = {
      tipo_item: tipo,
      placa: placaOuNulo(g("placa")),
      nome_item: g("nome_item").trim() || null,
      cliente_id: clienteId || null,
      cliente: clientes.find((c) => c.id === clienteId)?.nome ?? null,
      observacoes: g("observacoes").trim() || null,
      ano: g("ano").trim() ? Number(g("ano")) || null : null,
      km,
      atributos,
    };
    for (const c of COLUNAS_TEXTO) payload[c] = g(c).trim() || null;

    setSalvando(true);
    const { error } = veiculoInicial
      ? await supabase
          .from("veiculos")
          .update(payload as never)
          .eq("id", veiculoInicial.id)
      : await supabase.from("veiculos").insert(payload as never);
    setSalvando(false);

    if (error) {
      console.error(error);
      toast.error(
        error.code === "23505"
          ? "Já existe um item com esta placa nesta oficina"
          : "Não foi possível salvar",
      );
      return;
    }
    toast.success(veiculoInicial ? "Item atualizado" : "Item salvo");
    onSalvo?.();
    onOpenChange(false);
    reset();
  }

  const campos = CAMPOS_POR_TIPO[form.tipo_item];
  const campoCor = campos.find((c) => c.key === "cor") ?? null;
  const camposExtras = campos.filter((c) => c.key !== "cor");
  const mostrarPlaca =
    form.tipo_item === "carro" ||
    form.tipo_item === "moto" ||
    form.tipo_item === "caminhao" ||
    form.tipo_item === "van" ||
    form.tipo_item === "onibus" ||
    form.tipo_item === "trator" ||
    form.tipo_item === "maquina_agricola" ||
    form.tipo_item === "empilhadeira" ||
    form.tipo_item === "gerador";

  const getIconForField = (key: string) => {
    switch (key) {
      case "marca": return <CarFront className="h-4 w-4" />;
      case "modelo": return <CarFront className="h-4 w-4" />;
      case "ano": return <CalendarIcon className="h-4 w-4" />;
      case "cor": return <Palette className="h-4 w-4" />;
      case "combustivel": return <Fuel className="h-4 w-4" />;
      case "categoria": return <Tag className="h-4 w-4" />;
      case "uf": return <MapPin className="h-4 w-4" />;
      case "chassi": return <Hash className="h-4 w-4" />;
      case "renavam": return <Hash className="h-4 w-4" />;
      case "municipio": return <MapPin className="h-4 w-4" />;
      case "identificador": return <Tag className="h-4 w-4" />;
      case "km": return <Ruler className="h-4 w-4" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  const renderCampo = (c: CampoItem) => (
    <div key={c.key} className="space-y-2">
      <Label htmlFor={c.key} className="text-xs font-semibold text-muted-foreground ml-1">
        {c.label}
      </Label>
      {c.opcoes ? (
        <Select
          value={g(c.key) || "__vazio"}
          onValueChange={(v) => set(c.key, v === "__vazio" ? "" : v)}
        >
          <SelectTrigger
            id={c.key}
            className="h-11 w-full pl-11 relative bg-muted/30 border-primary/10 rounded-xl focus:ring-primary/20 focus:border-primary/50 transition-all"
          >
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">
              {getIconForField(c.key)}
            </span>
            <SelectValue placeholder={`Selecione ${c.label.toLowerCase()}`} />
          </SelectTrigger>
          <SelectContent className="max-h-64">
            <SelectItem value="__vazio">Não informado</SelectItem>
            {c.opcoes.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <div className="relative group">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors">
            {getIconForField(c.key)}
          </span>
          <Input
            id={c.key}
            value={g(c.key)}
            inputMode={c.numero ? "numeric" : undefined}
            onChange={(e) => set(c.key, e.target.value)}
            placeholder={c.placeholder}
            className="safari-input-fix h-11 w-full pl-11 bg-muted/30 border-primary/10 rounded-xl focus:border-primary/50 transition-all text-base"
          />
        </div>
      )}
    </div>
  );


  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!salvando) {
          onOpenChange(v);
          if (!v) reset();
        }
      }}
    >
      <DialogContent className="max-h-[95vh] w-[95vw] max-w-[95vw] overflow-hidden flex flex-col p-0 sm:max-w-2xl rounded-[18px] border-primary/20 bg-card shadow-2xl">
        <DialogHeader className="p-6 pb-2">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Car className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <DialogTitle className="text-xl font-bold">
                {veiculoInicial
                  ? `Alterar ${cfg.rotulo.toLowerCase()}`
                  : `Novo ${cfg.rotulo.toLowerCase()}`}
              </DialogTitle>
              <p className="text-xs font-medium text-primary uppercase tracking-wider">
                CADASTRO DE ITEM / {cfg.rotulo.toUpperCase()}
              </p>
            </div>
            <button
              onClick={() => onOpenChange(false)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-primary/10 text-muted-foreground hover:bg-primary/10 hover:text-primary transition-all"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-primary/5 border border-primary/10 p-3 text-xs leading-relaxed text-muted-foreground">
            <Info className="h-4 w-4 shrink-0 text-primary" />
            <span>Preencha o que for essencial. Os demais dados podem ser informados depois.</span>
          </div>
        </DialogHeader>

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

        <input
          ref={inputGaleria}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void aoEscolherFoto(file);
            if (inputGaleria.current) inputGaleria.current.value = "";
          }}
        />

        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-4 scrollbar-thin scrollbar-thumb-primary/20 scrollbar-track-transparent">
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Tipo do item</Label>
                <Select
                  value={form.tipo_item}
                  onValueChange={(v) => setForm((f) => ({ ...f, tipo_item: v as TipoItem }))}
                >
                  <SelectTrigger className="h-11 bg-muted/30 border-primary/10 rounded-xl focus:ring-primary/20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS_ITEM.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Cliente (opcional)</Label>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <Select
                    value={g("cliente_id") || "nenhum"}
                    onValueChange={(v) => set("cliente_id", v === "nenhum" ? "" : v)}
                  >
                    <SelectTrigger className="h-11 w-full min-w-0 bg-muted/30 border-primary/10 rounded-xl focus:ring-primary/20">
                      <div className="flex min-w-0 items-center gap-2">
                        <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <SelectValue placeholder="Sem cliente" />
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nenhum">Sem cliente</SelectItem>
                      {clientes.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setNovoCliente(true)}
                    className="h-11 shrink-0 rounded-xl border-primary/20 bg-transparent px-3 text-primary hover:bg-primary/5"
                  >
                    <Plus className="h-4 w-4" />
                    <span className="ml-1">Novo</span>
                  </Button>
                </div>

              </div>
            </div>

            {mostrarPlaca && (
              <div className="space-y-3">
                <Label htmlFor="placa" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Placa (opcional)</Label>
                <div className="relative group w-full">
                  <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    id="placa"
                    value={g("placa")}
                    onChange={(e) => set("placa", normalizarPlaca(e.target.value))}
                    onBlur={() => void buscarNoBanco(g("placa"))}
                    placeholder="Ex.: ABC1D23"
                    className="safari-input-fix h-11 w-full pl-11 font-bold tracking-widest uppercase bg-muted/30 border-primary/10 rounded-xl focus:border-primary/50 transition-all text-base"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    type="button"
                    onClick={() => void consultarNaWeb(g("placa"))}
                    disabled={consultando || lendo}
                    className="h-11 w-full rounded-xl gap-2 shadow-sm px-3"
                  >
                    {consultando ? <Loader2 className="animate-spin h-4 w-4 shrink-0" /> : <Search className="h-4 w-4 shrink-0" />}
                    <span className="truncate">Consultar</span>
                  </Button>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={lendo || consultando}
                        className="h-11 w-full rounded-xl border-primary/20 text-primary hover:bg-primary/5 bg-transparent border gap-2 shadow-sm px-3"
                      >
                        {lendo ? <Loader2 className="animate-spin h-4 w-4 shrink-0" /> : <Camera className="h-4 w-4 shrink-0" />}
                        <span className="truncate">Foto</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => inputFoto.current?.click()}>
                        <Camera className="mr-2 h-4 w-4" />
                        Tirar foto
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => inputGaleria.current?.click()}>
                        <Images className="mr-2 h-4 w-4" />
                        Escolher da galeria
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="nome_item" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">{cfg.rotulo}</Label>
              <div className="relative group">
                <Tag className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                  id="nome_item"
                  value={g("nome_item")}
                  onChange={(e) => set("nome_item", e.target.value)}
                  placeholder="Ex.: Onix, Strada, CG 160, Caloi Elite..."
                  className="safari-input-fix h-11 pl-11 bg-muted/30 border-primary/10 rounded-xl focus:border-primary/50 transition-all text-base"
                />
              </div>
            </div>

            {campoCor && renderCampo(campoCor)}

            <Collapsible open={maisAberto} onOpenChange={setMaisAberto}>
              <CollapsibleTrigger asChild>
                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-xl border border-primary/10 bg-muted/30 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-primary/5"
                >
                  <span>Mais informações do {cfg.rotulo.toLowerCase()}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-primary transition-transform duration-200 ${maisAberto ? "rotate-180" : ""}`}
                  />
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                <div ref={maisRef} className="space-y-4 pt-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {camposExtras.map((c) => renderCampo(c))}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="observacoes" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Observações</Label>
                    <Textarea
                      id="observacoes"
                      value={g("observacoes")}
                      onChange={(e) => set("observacoes", e.target.value)}
                      rows={3}
                      className="bg-muted/30 border-primary/10 rounded-xl focus:border-primary/50 transition-all resize-none"
                    />
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>

          </div>
        </div>

        <DialogFooter className="p-6 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))] border-t border-primary/10 flex-row gap-3">
          <Button 
            variant="ghost" 
            onClick={() => onOpenChange(false)}
            className="flex-1 h-12 rounded-xl text-muted-foreground hover:bg-muted/50 border border-transparent hover:border-primary/10"
          >
            Cancelar
          </Button>
          <Button 
            onClick={() => void salvar()} 
            disabled={salvando}
            className="flex-1 h-12 rounded-xl bg-primary hover:bg-primary-dark font-bold text-white shadow-lg shadow-primary/20 transition-all active:scale-[0.98]"
          >
            {salvando ? <Loader2 className="animate-spin mr-2 h-5 w-5" /> : <Save className="mr-2 h-5 w-5" />}
            {veiculoInicial ? "Atualizar" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>

      <ClienteDialog
        open={novoCliente}
        onOpenChange={setNovoCliente}
        onSaved={(c) => {
          set("cliente_id", c.id);
          void recarregarClientes();
        }}
      />
    </Dialog>
  );
}

