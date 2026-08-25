import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, PackagePlus, ScanBarcode, Search } from "lucide-react";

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
import { CodigoBarrasScanner } from "@/components/codigo-barras-scanner";
import {
  buscarProdutoPorCodigo,
  normalizarCodigo,
  qtdFmt,
  type ProdutoPorCodigo,
} from "@/lib/estoque";
import { movimentarEstoque } from "@/lib/estoque.functions";

type Props = {
  aberto: boolean;
  onOpenChange: (v: boolean) => void;
  /** Chamado quando o código lido não existe: abre o cadastro já preenchido. */
  onCadastrarNovo: (codigo: string) => void;
};

export function EntradaRapidaDialog({ aberto, onOpenChange, onCadastrarNovo }: Props) {
  const qc = useQueryClient();
  const mover = useServerFn(movimentarEstoque);
  const [codigo, setCodigo] = useState("");
  const [scannerAberto, setScannerAberto] = useState(false);
  const [produto, setProduto] = useState<ProdutoPorCodigo | null>(null);
  const [quantidade, setQuantidade] = useState("");

  useEffect(() => {
    if (!aberto) return;
    setCodigo("");
    setProduto(null);
    setQuantidade("");
  }, [aberto]);

  const procurar = useMutation({
    mutationFn: async (valor: string) => buscarProdutoPorCodigo(valor),
    onSuccess: (p, valor) => {
      if (!p) {
        toast.info("Código não cadastrado. Abrindo o cadastro do produto.");
        onOpenChange(false);
        onCadastrarNovo(normalizarCodigo(valor));
        return;
      }
      if (!p.ativo) {
        setProduto(null);
        toast.warning(`"${p.nome}" está inativo. Reative o produto para movimentar o estoque.`);
        return;
      }
      setProduto(p);
      setQuantidade("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const confirmar = useMutation({
    mutationFn: async () => {
      if (!produto) return;
      const qtd = Number(String(quantidade).replace(",", "."));
      if (!Number.isFinite(qtd) || qtd <= 0) throw new Error("Informe uma quantidade maior que zero");
      await mover({
        data: {
          produtoId: produto.id,
          tipo: "entrada",
          quantidade: qtd,
          motivo: "Entrada rápida por código de barras",
        },
      });
    },
    onSuccess: () => {
      toast.success("Entrada registrada");
      qc.invalidateQueries({ queryKey: ["produtos"] });
      qc.invalidateQueries({ queryKey: ["estoque-movimentacoes"] });
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const buscar = () => {
    const valor = normalizarCodigo(codigo);
    if (!valor) return;
    procurar.mutate(valor);
  };

  const novoSaldo =
    produto && Number.isFinite(Number(String(quantidade).replace(",", ".")))
      ? Number(produto.quantidade) + Number(String(quantidade).replace(",", "."))
      : null;

  return (
    <>
      <Dialog open={aberto} onOpenChange={onOpenChange}>
        <DialogContent className="w-[95vw] max-w-md rounded-[18px] p-0 overflow-hidden">
          <DialogHeader className="p-6 pb-2">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">
                <PackagePlus className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <DialogTitle className="text-xl font-bold">Entrada rápida</DialogTitle>
                <DialogDescription className="text-xs">
                  Escaneie ou digite o código e informe a quantidade recebida.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="px-6 pb-2 space-y-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="entrada-codigo"
                className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1"
              >
                Código de barras
              </Label>
              <div className="flex gap-2">
                <Input
                  id="entrada-codigo"
                  value={codigo}
                  autoComplete="off"
                  onChange={(e) => setCodigo(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      buscar();
                    }
                  }}
                  placeholder="Digite ou escaneie"
                  className="text-base rounded-xl bg-muted/30 border-primary/10 h-12"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setScannerAberto(true)}
                  className="h-12 w-12 shrink-0 rounded-xl border-primary/20"
                  aria-label="Escanear código de barras"
                >
                  <ScanBarcode className="h-5 w-5" />
                </Button>
                <Button
                  type="button"
                  onClick={buscar}
                  disabled={!normalizarCodigo(codigo) || procurar.isPending}
                  className="h-12 shrink-0 rounded-xl font-bold"
                >
                  {procurar.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            {produto && (
              <div className="space-y-3 rounded-xl border border-success/20 bg-success/5 p-4">
                <div>
                  <p className="text-sm font-bold text-foreground">{produto.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    Estoque atual: {qtdFmt(produto.quantidade)}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label
                    htmlFor="entrada-qtd"
                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1"
                  >
                    Quantidade recebida
                  </Label>
                  <Input
                    id="entrada-qtd"
                    inputMode="decimal"
                    value={quantidade}
                    autoFocus
                    onChange={(e) => setQuantidade(e.target.value)}
                    placeholder="0"
                    className="text-base rounded-xl bg-card border-primary/10 h-12 font-bold"
                  />
                </div>
                {novoSaldo !== null && quantidade.trim() !== "" && (
                  <p className="text-xs text-muted-foreground">
                    Novo estoque: <strong className="text-success">{qtdFmt(novoSaldo)}</strong>
                  </p>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="p-6 pt-2 flex gap-3 sm:justify-end">
            <Button variant="outline" className="rounded-xl font-bold" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => confirmar.mutate()}
              disabled={!produto || confirmar.isPending}
              className="rounded-xl bg-success text-success-foreground hover:bg-success/90 font-bold px-8"
            >
              {confirmar.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Confirmar entrada
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CodigoBarrasScanner
        aberto={scannerAberto}
        onOpenChange={setScannerAberto}
        onLido={(c) => {
          setCodigo(c);
          procurar.mutate(c);
        }}
      />
    </>
  );
}
