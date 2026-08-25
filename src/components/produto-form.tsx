import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Box, Info, ScanBarcode } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { CodigoBarrasScanner } from "@/components/codigo-barras-scanner";
import { categoriasPara, normalizarCodigo, qtdFmt, type Produto } from "@/lib/estoque";
import { mascaraMoeda, moedaParaCampo, parseMoeda } from "@/lib/utils";

const vazio = {
  nome: "",
  sku: "",
  codigo_barras: "",
  categoria: "",
  estoque_minimo: "",
  preco_custo: "",
  preco_venda: "",
  observacao: "",
  ativo: true,
  quantidade: "",
};

const num = (v: string) => Number(String(v).replace(",", ".")) || 0;

type Props = {
  aberto: boolean;
  onOpenChange: (v: boolean) => void;
  produto: Produto | null;
  tipoNegocio?: string | null;
  produtos: Produto[];
  /** Código lido no scanner quando o produto ainda não existe. */
  codigoInicial?: string | null;
  /** Abre a entrada de estoque no produto já existente com aquele código. */
  onEntradaProduto?: (p: Produto) => void;
};


export function ProdutoForm({
  aberto,
  onOpenChange,
  produto,
  tipoNegocio,
  produtos,
  codigoInicial,
  onEntradaProduto,
}: Props) {
  const qc = useQueryClient();
  const [form, setForm] = useState(vazio);
  const [scannerAberto, setScannerAberto] = useState(false);
  const categorias = categoriasPara(tipoNegocio);

  useEffect(() => {
    if (!aberto) return;
    setForm(
      produto
        ? {
            nome: produto.nome,
            sku: produto.sku ?? "",
            codigo_barras: produto.codigo_barras ?? "",
            categoria: produto.categoria ?? "",
            estoque_minimo: String(produto.estoque_minimo ?? ""),
            preco_custo: produto.preco_custo ? moedaParaCampo(produto.preco_custo) : "",
            preco_venda: produto.preco_venda ? moedaParaCampo(produto.preco_venda) : "",
            observacao: produto.observacao ?? "",
            ativo: produto.ativo,
            quantidade: "",
          }
        : { ...vazio, codigo_barras: normalizarCodigo(codigoInicial) },
    );
  }, [aberto, produto, codigoInicial]);

  const nomeRepetido =
    form.nome.trim().length > 1 &&
    produtos.some(
      (p) =>
        p.id !== produto?.id &&
        p.nome.trim().toLowerCase() === form.nome.trim().toLowerCase(),
    );

  const codigoNormalizado = normalizarCodigo(form.codigo_barras);
  const produtoDuplicado =
    codigoNormalizado.length > 0
      ? produtos.find(
          (p) => p.id !== produto?.id && normalizarCodigo(p.codigo_barras) === codigoNormalizado,
        ) ?? null
      : null;

  const salvar = useMutation({
    mutationFn: async () => {
      const nome = form.nome.trim();
      if (!nome) throw new Error("Informe o nome do produto");
      if (produtoDuplicado) {
        throw new Error(`Este código de barras já pertence a "${produtoDuplicado.nome}".`);
      }
      const payload = {
        nome,
        sku: form.sku.trim() || null,
        codigo_barras: codigoNormalizado || null,
        categoria: form.categoria.trim() || null,
        estoque_minimo: num(form.estoque_minimo),
        preco_custo: parseMoeda(form.preco_custo),
        preco_venda: parseMoeda(form.preco_venda),
        observacao: form.observacao.trim() || null,
        ativo: form.ativo,
      };
      if (produto) {
        const { error } = await supabase.from("produtos").update(payload).eq("id", produto.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("produtos")
          // organization_id é preenchido pelo trigger set_org_id no banco
          .insert({ ...payload, quantidade: num(form.quantidade) } as never);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(produto ? "Produto atualizado" : "Produto cadastrado");
      qc.invalidateQueries({ queryKey: ["produtos"] });
      onOpenChange(false);
    },
    onError: (e: Error) =>
      toast.error(
        e.message.includes("produtos_org_sku_idx")
          ? "Já existe um produto com este SKU nesta oficina."
          : e.message.includes("produtos_org_codigo_barras_idx")
            ? "Já existe um produto com este código de barras nesta oficina."
            : e.message,
      ),
  });


  return (
    <>
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[95vh] w-[95vw] max-w-[95vw] overflow-hidden flex flex-col p-0 sm:max-w-2xl rounded-[18px] border-primary/20 bg-card shadow-2xl">
        <DialogHeader className="p-6 pb-2">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Box className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <DialogTitle className="text-xl font-bold flex items-center gap-2 pr-4">
                {produto ? "Editar produto" : "Novo produto"}
              </DialogTitle>
              <p className="text-xs font-medium text-success uppercase tracking-wider">
                Catálogo de Materiais
              </p>
            </div>
          </div>
          <DialogDescription className="mt-4 flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-xs leading-relaxed">
            <Info className="h-4 w-4 shrink-0 text-primary" />
            <span>
              Cadastre peças, materiais e insumos. O estoque será movimentado automaticamente conforme o uso nas ordens de serviço.
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6 scrollbar-thin scrollbar-thumb-primary/20 scrollbar-track-transparent">
          <div className="grid gap-6">
            <div className="space-y-1.5">
              <Label htmlFor="prod-nome" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Nome do produto *</Label>
              <Input
                id="prod-nome"
                value={form.nome}
                className="text-base rounded-xl bg-muted/30 border-primary/10 h-11"
                onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                placeholder="Ex.: Pastilha de freio dianteira"
              />
              {nomeRepetido && (
                <p className="text-[10px] text-warning font-medium px-1">
                  Já existe um produto com este nome.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-codigo" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">
                Código de barras (opcional)
              </Label>
              <div className="flex gap-2">
                <Input
                  id="prod-codigo"
                  value={form.codigo_barras}
                  autoComplete="off"
                  className="text-base rounded-xl bg-muted/30 border-primary/10 h-12"
                  onChange={(e) => setForm((f) => ({ ...f, codigo_barras: e.target.value }))}
                  placeholder="Digite ou escaneie"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setScannerAberto(true)}
                  className="h-12 shrink-0 gap-2 rounded-xl border-primary/20 px-4 font-bold"
                >
                  <ScanBarcode className="h-5 w-5" /> Scanner
                </Button>
              </div>
              {produtoDuplicado && (
                <div className="rounded-xl border border-warning/30 bg-warning/5 p-3 space-y-2">
                  <p className="text-xs font-medium text-foreground">
                    Este código já é de <strong>{produtoDuplicado.nome}</strong> — estoque{" "}
                    {qtdFmt(produtoDuplicado.quantidade)}.
                  </p>
                  {onEntradaProduto && produtoDuplicado.ativo && (
                    <Button
                      type="button"
                      size="sm"
                      className="rounded-lg font-bold"
                      onClick={() => {
                        onOpenChange(false);
                        onEntradaProduto(produtoDuplicado);
                      }}
                    >
                      Fazer entrada nesse produto
                    </Button>
                  )}
                  {!produtoDuplicado.ativo && (
                    <p className="text-[11px] text-muted-foreground">
                      Esse produto está inativo. Reative-o para movimentar o estoque.
                    </p>
                  )}
                </div>
              )}
            </div>



            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-sku" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">SKU / Código Interno</Label>
                <Input
                  id="prod-sku"
                  value={form.sku}
                  className="text-base rounded-xl bg-muted/30 border-primary/10 h-11"
                  onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                  placeholder="Código único"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-cat" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Categoria</Label>
                <Select
                  value={form.categoria || "sem"}
                  onValueChange={(v) => setForm((f) => ({ ...f, categoria: v === "sem" ? "" : v }))}
                >
                  <SelectTrigger id="prod-cat" className="rounded-xl bg-muted/30 border-primary/10 h-11">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="sem">Sem categoria</SelectItem>
                    {categorias.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              {!produto && (
                <div className="space-y-1.5">
                  <Label htmlFor="prod-qtd" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Estoque Inicial</Label>
                  <Input
                    id="prod-qtd"
                    inputMode="decimal"
                    value={form.quantidade}
                    className="text-base rounded-xl bg-muted/30 border-primary/10 h-11 text-success font-bold"
                    onChange={(e) => setForm((f) => ({ ...f, quantidade: e.target.value }))}
                    placeholder="0"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="prod-min" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Estoque Mínimo</Label>
                <Input
                  id="prod-min"
                  inputMode="decimal"
                  value={form.estoque_minimo}
                  className="text-base rounded-xl bg-muted/30 border-primary/10 h-11"
                  onChange={(e) => setForm((f) => ({ ...f, estoque_minimo: e.target.value }))}
                  placeholder="0"
                />
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-custo" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Preço de Custo (R$)</Label>
                <Input
                  id="prod-custo"
                  inputMode="decimal"
                  value={form.preco_custo}
                  className="text-base rounded-xl bg-muted/30 border-primary/10 h-11"
                  onChange={(e) => setForm((f) => ({ ...f, preco_custo: mascaraMoeda(e.target.value) }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-venda" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Preço de Venda (R$)</Label>
                <Input
                  id="prod-venda"
                  inputMode="decimal"
                  value={form.preco_venda}
                  className="text-base rounded-xl bg-muted/30 border-primary/10 h-11 font-bold text-success"
                  onChange={(e) => setForm((f) => ({ ...f, preco_venda: mascaraMoeda(e.target.value) }))}
                />
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-border bg-muted/10 p-4 shadow-inner dark:bg-muted/20">
              <Label htmlFor="prod-obs" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">Observações (opcional)</Label>
              <Input
                id="prod-obs"
                value={form.observacao}
                className="resize-none border-border bg-card rounded-xl text-base h-11"
                onChange={(e) => setForm((f) => ({ ...f, observacao: e.target.value }))}
                placeholder="Marca, aplicação, prateleira..."
              />
            </div>

            {produto && (
              <div className="flex items-center justify-between p-4 rounded-xl border border-primary/10 bg-primary/5">
                <div className="space-y-0.5">
                  <Label htmlFor="prod-ativo" className="text-sm font-bold">Produto ativo</Label>
                  <p className="text-[10px] text-muted-foreground italic">Inativo oculta o produto de novas OS e orçamentos.</p>
                </div>
                <Switch
                  id="prod-ativo"
                  checked={form.ativo}
                  onCheckedChange={(v) => setForm((f) => ({ ...f, ativo: v }))}
                />
              </div>
            )}

            {produto && (
              <p className="text-[10px] text-muted-foreground italic px-1 text-center">
                A quantidade em estoque só muda por entrada, ajuste ou ordem de serviço.
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="sticky bottom-0 bg-card p-6 pt-2 border-t mt-auto flex items-center justify-between gap-3 sm:justify-end">
          <Button 
            variant="outline" 
            onClick={() => onOpenChange(false)}
            className="rounded-xl border-primary/20 hover:bg-primary/5 font-bold"
          >
            Cancelar
          </Button>
          <Button 
            onClick={() => salvar.mutate()} 
            disabled={salvar.isPending || Boolean(produtoDuplicado)}
            className="rounded-xl bg-success text-success-foreground hover:bg-success/90 shadow-lg shadow-success/20 font-bold px-8"
          >
            {salvar.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            {produto ? "Atualizar" : "Salvar produto"}
          </Button>
        </DialogFooter>
      </DialogContent>

      <CodigoBarrasScanner
        aberto={scannerAberto}
        onOpenChange={setScannerAberto}
        onLido={(c) => setForm((f) => ({ ...f, codigo_barras: c }))}
      />
    </Dialog>
  );
}


