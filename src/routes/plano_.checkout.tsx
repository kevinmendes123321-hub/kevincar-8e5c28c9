import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAcesso } from "@/hooks/use-acesso";
import {
  consultarStatusPagamento,
  criarCheckoutAssinatura,
  obterDadosCobranca,
  prepararPagamentoPix,
} from "@/lib/assinatura-asaas.functions";
import { PLANO_LABEL, type Plano } from "@/lib/planos";
import { PLANOS_VENDA } from "@/lib/vendas";
import { brl } from "@/lib/utils";
import { rastrearMeta } from "@/lib/meta-eventos";
import { lerUtmSalvas } from "@/lib/utmify";

type Forma = "pix" | "cartao";

const PLANOS: Plano[] = ["basico", "profissional", "premium"];

export const Route = createFileRoute("/plano_/checkout")({
  head: () => ({
    meta: [
      { title: "Pagamento do plano | Gestor Pro" },
      {
        name: "description",
        content:
          "Finalize a assinatura do Gestor Pro por Pix dentro do sistema, com QR Code e copia e cola.",
      },
      { property: "og:title", content: "Pagamento do plano | Gestor Pro" },
      {
        property: "og:description",
        content: "Pague sua mensalidade do Gestor Pro por Pix, sem sair do sistema.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: (busca: Record<string, unknown>): { plano: Plano; forma: Forma } => {
    const p = busca["plano"];
    const f = busca["forma"];
    return {
      plano: (PLANOS as string[]).includes(String(p)) ? (p as Plano) : "profissional",
      forma: f === "cartao" ? "cartao" : "pix",
    };
  },
  component: CheckoutPage,
});

type Pix = {
  cobrancaId: string;
  status: string;
  pago: boolean;
  valor: number;
  vencimento: string | null;
  qrImagem: string | null;
  qrPayload: string | null;
  invoiceUrl: string | null;
};

function dataBr(v: string | null) {
  return v ? new Date(`${v.slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR") : null;
}

function CheckoutPage() {
  const { plano, forma } = useSearch({ from: "/plano_/checkout" });
  const navigate = useNavigate();
  const { papel, isSuperAdmin, contexto, falhou } = useAcesso();
  // papel nulo = contexto carregando ou com falha; nunca significa "não é dono".
  const contextoPronto = Boolean(contexto);
  const erroContexto = falhou && !contextoPronto;
  const ehStaff = contextoPronto && !isSuperAdmin && papel !== null && papel !== "owner";
  const ehDono = !ehStaff && !erroContexto && contextoPronto;

  const gerarPix = useServerFn(prepararPagamentoPix);
  const consultar = useServerFn(consultarStatusPagamento);
  const checkoutCartao = useServerFn(criarCheckoutAssinatura);
  const dadosCobranca = useServerFn(obterDadosCobranca);

  const [pix, setPix] = useState<Pix | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [conferindo, setConferindo] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const [responsavel, setResponsavel] = useState<{ nome: string; email: string } | null>(null);
  const iniciado = useRef(false);

  const venda = PLANOS_VENDA.find((p) => p.id === plano);
  const valor = pix?.valor ?? venda?.preco ?? 0;

  const carregarPix = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const r = await gerarPix({ data: { plano, forma: "pix", utm: lerUtmSalvas() } });
      setPix(r as Pix);
      // Cobrança Pix realmente gerada = checkout iniciado com forma escolhida.
      const valorPix = (r as Pix).valor ?? venda?.preco ?? null;
      void rastrearMeta("InitiateCheckout", { value: valorPix, plano, periodo: "mensal" });
      void rastrearMeta("AddPaymentInfo", { value: valorPix, plano, periodo: "mensal" });
      if ((r as Pix).pago) setConfirmado(true);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Não foi possível gerar a cobrança Pix.";
      if (msg.includes("perfil") || msg.includes("CPF") || msg.includes("CEP") || msg.includes("endereço")) {
        setErro("Dados de cobrança incompletos. Por favor, preencha seu CPF/CNPJ e endereço completo no perfil da empresa para liberar o pagamento.");
      } else {
        setErro(msg);
      }
    } finally {
      setCarregando(false);
    }
  }, [gerarPix, plano, venda?.preco]);

  const verificar = useCallback(
    async (silencioso: boolean) => {
      if (!silencioso) setConferindo(true);
      try {
        const r = await consultar({ data: { cobrancaId: pix?.cobrancaId ?? null } });
        if (r.ativo || r.pagoNoAsaas) setConfirmado(true);
        else if (!silencioso) toast.info("Ainda não identificamos o pagamento.");
      } catch {
        if (!silencioso) toast.error("Não foi possível consultar o pagamento agora.");
      } finally {
        if (!silencioso) setConferindo(false);
      }
    },
    [consultar, pix?.cobrancaId],
  );

  useEffect(() => {
    if (!ehDono || iniciado.current) return;
    iniciado.current = true;
    void dadosCobranca({})
      .then((r: any) => setResponsavel({ nome: r?.dados?.responsavel ?? "", email: r?.dados?.email ?? "" }))
      .catch(() => setResponsavel(null));
    if (forma === "pix") void carregarPix();
  }, [ehDono, forma, carregarPix, dadosCobranca]);

  useEffect(() => {
    if (confirmado || !pix?.cobrancaId) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void verificar(true);
    }, 15000);
    return () => clearInterval(t);
  }, [confirmado, pix?.cobrancaId, verificar]);

  async function copiar() {
    if (!pix?.qrPayload) return;
    try {
      await navigator.clipboard.writeText(pix.qrPayload);
      toast.success("Código Pix copiado.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o código manualmente.");
    }
  }

  async function pagarComCartao() {
    setCarregando(true);
    setErro(null);
    try {
      const { url } = await checkoutCartao({ data: { plano, forma: "cartao", utm: lerUtmSalvas() } });
      // Link de pagamento criado = checkout iniciado no cartão.
      await rastrearMeta("InitiateCheckout", {
        value: venda?.preco ?? null,
        plano,
        periodo: "mensal",
      });
      await rastrearMeta("AddPaymentInfo", {
        value: venda?.preco ?? null,
        plano,
        periodo: "mensal",
      });
      window.location.href = url;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Não foi possível abrir o pagamento.";
      if (msg.includes("perfil") || msg.includes("CPF") || msg.includes("CEP") || msg.includes("endereço")) {
        setErro("Dados de cobrança incompletos. Por favor, preencha seu CPF/CNPJ e endereço completo no perfil da empresa para liberar o pagamento.");
      } else {
        toast.error(msg);
      }
      setCarregando(false);
    }
  }

  if (!ehDono) {
    return (
      <div className="space-y-4">
        <PageHeader title="Pagamento" subtitle="Assinatura do Gestor Pro" />
        <Card>
          <CardContent className="p-4 text-sm text-muted-foreground">
            {ehStaff
              ? "Somente o proprietário da empresa pode contratar ou alterar o plano."
              : erroContexto
                ? "Não foi possível carregar os dados da sua conta agora. Atualize a página e tente novamente."
                : "Carregando seus dados..."}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Pagamento" subtitle="Finalize a assinatura do Gestor Pro" />

      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 w-fit"
        onClick={() => void navigate({ to: "/plano" })}
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar aos planos
      </Button>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4 lg:order-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Resumo da compra</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Linha rotulo="Produto" valor="Gestor Pro" />
              <Linha rotulo="Plano" valor={PLANO_LABEL[plano]} />
              <Linha rotulo="Valor mensal" valor={brl(valor)} destaque />
              <Linha rotulo="Cobrança" valor="Mensal" />
              <Linha
                rotulo="Forma de pagamento"
                valor={forma === "pix" ? "Pix" : "Cartão de crédito"}
              />
              {responsavel?.nome && <Linha rotulo="Responsável" valor={responsavel.nome} />}
              {responsavel?.email && <Linha rotulo="E-mail" valor={responsavel.email} />}
              {pix?.vencimento && (
                <Linha rotulo="Vencimento" valor={dataBr(pix.vencimento) ?? "—"} />
              )}
            </CardContent>
          </Card>

          <div className="flex items-start gap-2 rounded-lg border border-border bg-card p-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p className="text-xs text-muted-foreground">
              {forma === "pix"
                ? "O Pix não é débito automático. Todo mês uma nova cobrança será gerada para pagamento."
                : "Cobrança mensal automática. Os dados do cartão são digitados na página segura do Asaas — o Gestor Pro nunca recebe esses dados."}
            </p>
          </div>
        </div>

        <div className="space-y-4 lg:order-1">
          {confirmado ? (
            <Card className="border-primary/50">
              <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
                <CheckCircle2 className="h-10 w-10 text-primary" />
                <p className="text-lg font-semibold text-foreground">Pagamento confirmado</p>
                <p className="text-sm text-muted-foreground">
                  Seu plano {PLANO_LABEL[plano]} está liberado. Bom trabalho!
                </p>
                <Button className="w-full sm:w-auto" onClick={() => void navigate({ to: "/" })}>
                  Ir para o sistema
                </Button>
              </CardContent>
            </Card>
          ) : forma === "cartao" ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Cartão de crédito</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Por segurança, os dados do cartão são digitados na página oficial do Asaas.
                  O Gestor Pro nunca recebe número, validade ou CVV.
                </p>
                <Button 
                  className="w-full" 
                  disabled={carregando && !erro} 
                  onClick={() => void pagarComCartao()}
                >
                  {carregando && !erro ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CreditCard className="h-4 w-4" />
                  )}
                  Pagar com cartão
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">Pague com Pix</CardTitle>
                  <Badge variant="secondary">Aguardando pagamento</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {carregando && !pix && !erro && (
                  <div className="flex flex-col gap-4 py-8">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Gerando seu QR Code...
                    </div>
                    <div className="h-56 w-56 self-center rounded-lg bg-muted animate-pulse" />
                    <div className="h-10 w-full rounded-lg bg-muted animate-pulse" />
                  </div>
                )}

                {erro && (
                  <div className="flex flex-col gap-4">
                    <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                      <p className="text-sm text-foreground">{erro}</p>
                    </div>
                    {erro.includes("Dados de cobrança incompletos") && (
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          const el = document.getElementById("cob-responsavel");
                          if (el) {
                            el.scrollIntoView({ behavior: "smooth", block: "center" });
                            (el as HTMLInputElement).focus();
                          } else {
                            navigate({ to: "/plano" });
                          }
                        }}
                      >
                        Completar perfil agora
                      </Button>
                    )}
                  </div>
                )}

                {pix?.qrImagem && (
                  <div className="flex justify-center">
                    <img
                      src={`data:image/png;base64,${pix.qrImagem}`}
                      alt={`QR Code Pix do plano ${PLANO_LABEL[plano]}`}
                      className="h-56 w-56 rounded-lg bg-white p-2"
                      width={224}
                      height={224}
                    />
                  </div>
                )}

                {pix?.qrPayload && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">Pix copia e cola</p>
                    <p className="max-h-24 overflow-y-auto break-all rounded-lg border border-border bg-muted/40 p-2 font-mono text-xs text-muted-foreground">
                      {pix.qrPayload}
                    </p>
                    <Button className="w-full" onClick={() => void copiar()}>
                      <Copy className="h-4 w-4" />
                      Copiar Pix
                    </Button>
                  </div>
                )}

                {pix && !pix.qrPayload && !pix.qrImagem && (
                  <p className="text-sm text-muted-foreground">
                    A cobrança foi criada, mas o QR Code ainda está sendo gerado. Toque em
                    Atualizar em alguns instantes.
                  </p>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="outline"
                    className="w-full"
                    disabled={conferindo}
                    onClick={() => void verificar(false)}
                  >
                    {conferindo ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    Atualizar status
                  </Button>
                  {(erro || (pix && !pix.qrPayload)) && (
                    <Button
                      variant="outline"
                      className="w-full"
                      disabled={carregando}
                      onClick={() => void carregarPix()}
                    >
                      <QrCode className="h-4 w-4" />
                      Gerar novamente
                    </Button>
                  )}
                </div>

                <p className="text-xs text-muted-foreground">
                  A liberação do plano acontece automaticamente assim que o banco confirmar o
                  pagamento — normalmente em poucos segundos.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Linha({
  rotulo,
  valor,
  destaque,
}: {
  rotulo: string;
  valor: string;
  destaque?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground">{rotulo}</span>
      <span
        className={
          destaque ? "text-right font-semibold text-foreground" : "text-right text-foreground"
        }
      >
        {valor}
      </span>
    </div>
  );
}
