import { useEffect, useRef, useState } from "react";
import { Camera, Keyboard, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizarCodigo } from "@/lib/estoque";

type Props = {
  aberto: boolean;
  onOpenChange: (v: boolean) => void;
  /** Recebe o código já normalizado (sem espaços nas pontas). */
  onLido: (codigo: string) => void;
};

/**
 * Leitor de código de barras por câmera (@zxing/browser importado sob demanda).
 * Sempre oferece também a digitação manual — serve para leitor USB, que
 * funciona como teclado, e para quando a câmera é negada.
 */
export function CodigoBarrasScanner({ aberto, onOpenChange, onLido }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pararRef = useRef<(() => void) | null>(null);
  const [erroCamera, setErroCamera] = useState<string | null>(null);
  const [iniciando, setIniciando] = useState(true);
  const [manual, setManual] = useState("");

  useEffect(() => {
    if (!aberto) return;
    let cancelado = false;
    setManual("");
    setErroCamera(null);
    setIniciando(true);

    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        if (cancelado) return;
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } } },
          videoRef.current as HTMLVideoElement,
          (result) => {
            if (!result) return;
            const codigo = normalizarCodigo(result.getText());
            if (!codigo) return;
            pararRef.current?.();
            onLido(codigo);
            onOpenChange(false);
          },
        );
        if (cancelado) {
          controls.stop();
          return;
        }
        pararRef.current = () => controls.stop();
        setIniciando(false);
      } catch {
        if (cancelado) return;
        setIniciando(false);
        setErroCamera(
          "Não foi possível abrir a câmera. Verifique a permissão do navegador ou digite o código abaixo.",
        );
      }
    })();

    return () => {
      cancelado = true;
      pararRef.current?.();
      pararRef.current = null;
    };
  }, [aberto, onLido, onOpenChange]);

  const confirmarManual = () => {
    const codigo = normalizarCodigo(manual);
    if (!codigo) return;
    onLido(codigo);
    onOpenChange(false);
  };

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-md rounded-[18px] p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Camera className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <DialogTitle className="text-xl font-bold">Escanear código de barras</DialogTitle>
              <DialogDescription className="text-xs">
                Aponte a câmera para o código da embalagem.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="px-6 pb-6 space-y-4">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-black">
            <video
              ref={videoRef}
              className="h-full w-full object-cover"
              muted
              playsInline
              autoPlay
            />
            {iniciando && (
              <div className="absolute inset-0 grid place-items-center text-white/80">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            )}
          </div>

          {erroCamera && <p className="text-xs text-warning font-medium">{erroCamera}</p>}

          <div className="space-y-1.5">
            <Label
              htmlFor="scanner-manual"
              className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1 flex items-center gap-1.5"
            >
              <Keyboard className="h-3.5 w-3.5" /> Digitar ou bipar com leitor
            </Label>
            <div className="flex gap-2">
              <Input
                id="scanner-manual"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    confirmarManual();
                  }
                }}
                placeholder="Código de barras"
                className="text-base rounded-xl bg-muted/30 border-primary/10 h-11"
                autoComplete="off"
              />
              <Button
                onClick={confirmarManual}
                disabled={!normalizarCodigo(manual)}
                className="rounded-xl font-bold shrink-0"
              >
                Usar
              </Button>
            </div>
          </div>

          <Button
            variant="outline"
            className="w-full rounded-xl font-bold"
            onClick={() => onOpenChange(false)}
          >
            Fechar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
