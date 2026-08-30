import { useState, useRef, useMemo, useCallback, useEffect } from "react";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { AlertTriangle, BarChart3, Briefcase, Check, CreditCard, Crown, Loader2, QrCode, ShieldCheck, Sparkles, X, CheckCircle2, ArrowRight, ChevronRight, Lock, Receipt, Pencil } from "lucide-react";
import { toast } from "sonner";


import { DadosCobranca } from "@/components/dados-cobranca";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAcesso } from "@/hooks/use-acesso";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CartaoForm, type CartaoData } from "@/components/cartao-form";
import { PixCheckout } from "@/components/pix-checkout";

import { PLANOS_VENDA } from "@/lib/vendas";
import { PLANO_LABEL, type Plano } from "@/lib/planos";
import {
  PERIODOS,
  PERIODO_DESCONTO,
  PERIODO_LABEL,
  PERIODO_MESES,
  normalizarPeriodo,
  sufixoPeriodo,
  valorDoPeriodo,
  valorEquivalenteMensal,
  type Periodo,
} from "@/lib/periodos";
import { brl, cn, moedaParaCampo } from "@/lib/utils";
import { lerUtmSalvas } from "@/lib/utmify";
import { rastrearMeta } from "@/lib/meta-eventos";
import { prepararPagamentoPix, confirmarPagamentoCartao, criarCheckoutAssinatura, obterDadosCobranca } from "@/lib/assinatura-asaas.functions";
import { formatarDocumento, validarCobranca, type DadosCobranca as DadosCobrancaType } from "@/lib/cobranca";
import { mascararTelefone } from "@/lib/telefone";
import { useServerFn } from "@tanstack/react-start";

export const Route = createFileRoute("/plano")({
  head: () => ({
    meta: [
      { title: "Meu plano | Gestor Pro" },
      {
        name: "description",
        content:
          "Veja a situação da sua assinatura e escolha o plano Básico, Profissional ou Premium do Gestor Pro.",
      },
      { property: "og:title", content: "Meu plano | Gestor Pro" },
      {
        property: "og:description",
        content: "Assine o Gestor Pro e mantenha a gestão do seu negócio liberada.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: (busca: Record<string, unknown>): { checkout?: string } =>
    typeof busca["checkout"] === "string" ? { checkout: busca["checkout"] as string } : {},
  component: PlanoPage,
});

function PlanoPage() {
  const { checkout } = useSearch({ from: "/plano" });
  const navigate = useNavigate();
  const {
    contexto,
    planoEfetivo,
    emTeste,
    diasTeste,
    papel,
    isSuperAdmin,
    falhou,
    carregando: carregandoAcesso,
    recarregar,
  } = useAcesso();

  const [periodo, setPeriodo] = useState<Periodo>("mensal");
  const [carregando, setCarregando] = useState<Plano | null>(null);
  const [planoEmCheckout, setPlanoEmCheckout] = useState<Plano | null>(null);
  const [cobrancaOk, setCobrancaOk] = useState(false);
  const [etapaCheckout, setEtapaCheckout] = useState<"metodo" | "pix" | "cartao" | "dados-basicos">("metodo");
  // Quando o Pix pede os dados, só o básico é obrigatório (sem endereço).
  const [dadosApenasBasico, setDadosApenasBasico] = useState(false);
  const [dadosCobrancaIniciais, setDadosCobrancaIniciais] = useState<any>(null);

  // Seção fixa "Dados de cobrança" (resumo + edição), acima do seletor de período.
  const [resumoCobranca, setResumoCobranca] = useState<DadosCobrancaType | null>(null);
  const [resumoCarregando, setResumoCarregando] = useState(true);
  const [dadosDialogAberto, setDadosDialogAberto] = useState(false);
  const [editarDadosCompletos, setEditarDadosCompletos] = useState(false);
  const [metodoPendente, setMetodoPendente] = useState<"pix" | "cartao" | null>(null);

  const [checkoutAtivo, setCheckoutAtivo] = useState(false);
  const [pixData, setPixData] = useState<any>(null);
  const [cartaoAprovado, setCartaoAprovado] = useState<boolean | null>(null);

  const [processandoPagamento, setProcessandoPagamento] = useState(false);
  const cartaoFormRef = useRef<{ submit: () => void }>(null);

  const fetchPix = useServerFn(prepararPagamentoPix);
  const fetchCartao = useServerFn(confirmarPagamentoCartao);
  const fetchCheckout = useServerFn(criarCheckoutAssinatura);
  const fetchObterDados = useServerFn(obterDadosCobranca);

  const carregarResumoCobranca = useCallback(async () => {
    setResumoCarregando(true);
    try {
      const r = await fetchObterDados({});
      setResumoCobranca(r.dados);
      setDadosCobrancaIniciais(r.dados);
      setCobrancaOk(Object.keys(validarCobranca(r.dados)).length === 0);
    } catch (e) {
      console.error("Erro ao carregar resumo dos dados de cobrança", e);
      setResumoCobranca(null);
    } finally {
      setResumoCarregando(false);
    }
  }, [fetchObterDados]);

  const assinatura = (contexto as any)?.assinatura ?? null;
  const status: string | null = assinatura?.status ?? null;
  // Papéis conhecidos que NÃO podem contratar. "null" nunca significa staff:
  // pode ser contexto ainda carregando ou consulta que falhou.
  const contextoPronto = Boolean(contexto);
  const erroContexto = falhou && !contextoPronto;
  const carregandoContexto = !contextoPronto && !erroContexto;
  
  const ehStaff = contextoPronto && !isSuperAdmin && papel !== null && papel !== "owner";
  // O estado da assinatura (vencida, cancelada, suspensa, teste expirado) nunca
  // interfere aqui: proprietário continua proprietário e sempre pode contratar.
  const podeContratar = !ehStaff && !erroContexto && !carregandoContexto;
  const pagamentoVencido = Boolean((contexto as any)?.pagamento_vencido);
  const diasCarencia: number | null = (contexto as any)?.dias_carencia ?? null;
  const dataBr = (v: string | null | undefined) =>
    v ? new Date(`${String(v).slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR") : null;
  const ultimoPagamento = dataBr(assinatura?.ultimo_pagamento_em);
  const proximaCobranca = dataBr(assinatura?.proxima_cobranca);
  const errosResumoCobranca = useMemo(
    () => (resumoCobranca ? validarCobranca(resumoCobranca) : null),
    [resumoCobranca],
  );
  const resumoCobrancaCompleto =
    errosResumoCobranca !== null && Object.keys(errosResumoCobranca).length === 0;

  useEffect(() => {
    if (!podeContratar) {
      setResumoCarregando(false);
      return;
    }
    void carregarResumoCobranca();
  }, [podeContratar, carregarResumoCobranca]);

  // ViewPlans: abertura da tela de planos, uma vez por sessão.
  useEffect(() => {
    void rastrearMeta("ViewPlans", { umaVezPorSessao: "view-plans" });
  }, []);

  const valorPlano = (p: Plano) => {
    const preco = PLANOS_VENDA.find((v) => v.id === p)?.preco;
    return typeof preco === "number" ? valorDoPeriodo(preco, periodo) : null;
  };

  async function iniciarCheckout(plano: Plano) {
    setPlanoEmCheckout(plano);
    setCartaoAprovado(null);
    setPixData(null);
    setDadosApenasBasico(false);
    setMetodoPendente(null);
    setCarregando(plano);

    try {
      const r = await fetchObterDados({});
      const completo = Object.keys(validarCobranca(r.dados)).length === 0;
      setDadosCobrancaIniciais(r.dados);
      setResumoCobranca(r.dados);
      setCobrancaOk(completo);
      setEtapaCheckout(completo ? "metodo" : "dados-basicos");
      setCheckoutAtivo(true);

      void rastrearMeta("InitiateCheckout", {
        plano,
        periodo,
        value: valorPlano(plano),
      });
    } catch (e) {
      console.error("Erro ao pré-carregar dados", e);
      setEtapaCheckout("metodo");
      setCheckoutAtivo(true);
    } finally {
      setCarregando(null);
    }
  }

  async function escolherMetodo(metodo: "cartao" | "pix") {
    if (!planoEmCheckout) return;
    setMetodoPendente(metodo);
    
    if (metodo === "pix") {
      setCarregando(planoEmCheckout);
      try {
        const res = await fetchPix({ data: { plano: planoEmCheckout, forma: "pix", periodo, utm: lerUtmSalvas() } });
        setPixData(res);
        setEtapaCheckout("pix");
        // Forma de pagamento escolhida e cobrança gerada.
        void rastrearMeta("AddPaymentInfo", {
          plano: planoEmCheckout,
          periodo,
          value: valorPlano(planoEmCheckout),
        });
      } catch (err: any) {
        if (err.message?.includes("Dados obrigatórios faltando") || err.message?.includes("Dados de cobrança incompletos")) {
          // No Pix pedimos apenas o básico (nome, CPF/CNPJ, e-mail, telefone).
          setDadosApenasBasico(true);
          setEtapaCheckout("dados-basicos");
          // O formulário abre no próprio fluxo e destaca somente o que falta.
        } else {
          toast.error(err.message || "Erro ao gerar PIX");
        }
      } finally {
        setCarregando(null);
      }
    } else {
      // Cartão: valida se os dados da organização estão completos ANTES de abrir o formulário
      try {
        // Buscamos dados atualizados do servidor para garantir validação real
        const r = await fetchObterDados({});
        setDadosCobrancaIniciais(r.dados);
        const erros = validarCobranca(r.dados);
        const completo = Object.keys(erros).length === 0;
        
        if (completo) {
          setEtapaCheckout("cartao");
          // Cartão escolhido e formulário de pagamento aberto.
          void rastrearMeta("AddPaymentInfo", {
            plano: planoEmCheckout,
            periodo,
            value: valorPlano(planoEmCheckout),
          });
        } else {
          setDadosApenasBasico(false);
          setEtapaCheckout("dados-basicos");
          // O formulário abre no próprio fluxo e destaca somente o que falta.
        }
      } catch (err) {
        console.error("Erro ao validar dados", err);
        setDadosApenasBasico(false);
        setEtapaCheckout("dados-basicos");
      }
    }
  }



  async function handleCartaoSubmit(data: CartaoData, plano: Plano) {
    setProcessandoPagamento(true);
    try {
      const res = await fetchCartao({ data: { plano, periodo, cartao: data, utm: lerUtmSalvas() } });
      if (res.aprovado) {
        setCartaoAprovado(true);
        toast.success("Assinatura realizada com sucesso!");
        setTimeout(() => {
          setCheckoutAtivo(false);
          recarregar();
        }, 3000);
      } else {
        setCartaoAprovado(false);
        toast.error("O pagamento foi recusado pela operadora.");
      }
    } catch (err: any) {
      toast.error(err.message || "Erro ao processar cartão");
      setCartaoAprovado(false);
    } finally {
      setProcessandoPagamento(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Meu plano" subtitle="Gerencie sua assinatura e dados de cobrança" />

      {checkout === "sucesso" && (
        <Card className="border-primary/40">
          <CardContent className="flex items-start gap-3 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold text-foreground">Pagamento em processamento</p>
              <p className="text-sm text-muted-foreground">
                Recebemos seu pagamento. Assim que a operadora confirmar, o plano é liberado
                automaticamente — pode levar alguns minutos.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
      {(checkout === "cancelado" || checkout === "expirado") && (
        <Card>
          <CardContent className="p-4 text-sm text-muted-foreground">
            {checkout === "cancelado"
              ? "O pagamento foi cancelado. Você pode escolher um plano novamente quando quiser."
              : "A página de pagamento expirou. Escolha o plano novamente para gerar um novo link."}
          </CardContent>
        </Card>
      )}

      <Card className="relative overflow-hidden border-success/20 bg-card/50 shadow-lg shadow-success/5">
        <div className="absolute -right-8 -top-8 rotate-12 opacity-[0.03]">
          <Crown className="h-48 w-48 text-success" />
        </div>
        
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-success/10 shadow-inner">
            <Crown className="h-8 w-8 text-success" />
          </div>

          <div className="flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-foreground">Situação atual</h3>
              {planoEfetivo && (
                <Badge variant="outline" className="border-success/30 bg-success/10 text-success">
                  Plano {PLANO_LABEL[planoEfetivo]}
                  {status === "ativa" && assinatura?.periodo
                    ? ` · ${PERIODO_LABEL[normalizarPeriodo(assinatura.periodo)]}`
                    : ""}
                </Badge>
              )}
            </div>
            
            <div className="flex flex-col gap-1">
              {carregandoAcesso && !contexto ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> 
                  Carregando sua assinatura…
                </div>
              ) : falhou || !contexto ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm text-destructive">
                    Não foi possível carregar sua assinatura.
                  </p>
                  <Button size="sm" variant="outline" className="h-8" onClick={() => void recarregar()}>
                    Tentar novamente
                  </Button>
                </div>
              ) : emTeste ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-success">
                    <div className="h-2 w-2 rounded-full bg-success animate-pulse" />
                    Período de teste ativo
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {diasTeste !== null && diasTeste !== undefined
                      ? diasTeste <= 0
                        ? "Último dia de teste. Escolha um plano para continuar sem interrupção."
                        : `Faltam ${diasTeste} ${diasTeste === 1 ? "dia" : "dias"} de teste. Escolha um plano para continuar sem interrupção.`
                      : "Escolha um plano para continuar sem interrupção."}
                  </p>
                </div>
              ) : status === "ativa" && planoEfetivo ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-success">
                    <div className="h-2 w-2 rounded-full bg-success" />
                    Assinatura ativa.
                  </div>
                  {(ultimoPagamento || proximaCobranca) && (
                    <p className="text-sm text-muted-foreground">
                      {pagamentoVencido ? (
                        <span className="text-destructive font-medium">
                          Pagamento em aberto. 
                          {diasCarencia !== null && diasCarencia > 0 
                            ? ` Regularize em até ${diasCarencia} ${diasCarencia === 1 ? 'dia' : 'dias'}.` 
                            : ' Regularize hoje.'}
                        </span>
                      ) : (
                        proximaCobranca && `Próxima cobrança em ${proximaCobranca}.`
                      )}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <div className="h-2 w-2 rounded-full bg-muted-foreground/30" />
                    {status === "vencida"
                      ? "Assinatura vencida."
                      : status === "suspensa"
                        ? "Assinatura suspensa."
                        : status === "cancelada"
                          ? "Assinatura cancelada."
                          : "Sem plano ativo."}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Seus dados continuam guardados com segurança.
                  </p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {podeContratar && (
        <Card className="border-border/50 bg-card/50 shadow-lg shadow-black/5">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success/10">
                <Receipt className="h-5 w-5 text-success" />
              </div>
              <div className="min-w-0 space-y-2">
                <div>
                  <h3 className="font-bold text-foreground">Dados de cobrança</h3>
                  {resumoCarregando ? (
                    <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Carregando dados...
                    </p>
                  ) : resumoCobrancaCompleto ? (
                    <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-success">
                      <CheckCircle2 className="h-4 w-4" />
                      Dados completos
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">
                      Complete os dados usados para emitir suas cobranças.
                    </p>
                  )}
                </div>

                {!resumoCarregando && resumoCobranca && (
                  <div className="grid gap-x-6 gap-y-1 text-xs text-muted-foreground sm:grid-cols-3">
                    <p>
                      <span className="font-medium text-foreground">CPF/CNPJ:</span>{" "}
                      {resumoCobranca.documento
                        ? formatarDocumento(resumoCobranca.documento)
                        : "Não informado"}
                    </p>
                    <p className="truncate">
                      <span className="font-medium text-foreground">E-mail:</span>{" "}
                      {resumoCobranca.email || "Não informado"}
                    </p>
                    <p>
                      <span className="font-medium text-foreground">Telefone:</span>{" "}
                      {resumoCobranca.telefone
                        ? mascararTelefone(resumoCobranca.telefone)
                        : "Não informado"}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <Button
              type="button"
              variant={resumoCobrancaCompleto ? "outline" : "default"}
              className="w-full shrink-0 sm:w-auto"
              disabled={resumoCarregando}
              onClick={() => {
                setEditarDadosCompletos(resumoCobrancaCompleto);
                setDadosDialogAberto(true);
              }}
            >
              {resumoCobrancaCompleto ? (
                <Pencil className="h-4 w-4" />
              ) : (
                <Receipt className="h-4 w-4" />
              )}
              {resumoCobrancaCompleto ? "Editar dados" : "Completar dados"}
            </Button>
          </CardContent>
        </Card>
      )}

      {erroContexto && (
        <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div className="flex-1 space-y-2">
            <p className="text-sm text-muted-foreground">
              Não foi possível carregar os dados da sua conta agora. Isso não altera seu plano nem
              suas permissões — tente novamente.
            </p>
            <Button size="sm" variant="outline" onClick={() => void recarregar()}>
              Tentar novamente
            </Button>
          </div>
        </div>
      )}

      {ehStaff && (
        <div className="rounded-xl border border-warning/20 bg-warning/5 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
          <p className="text-sm text-muted-foreground">
            Somente o proprietário da empresa pode contratar ou alterar o plano da organização.
          </p>
        </div>
      )}

      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-border/50 bg-card/40 p-1.5 sm:gap-2 sm:p-2">
        {PERIODOS.map((op) => {
          const ativo = periodo === op;
          return (
            <button
              key={op}
              type="button"
              onClick={() => setPeriodo(op)}
              aria-pressed={ativo}
              className={cn(
                "flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center transition-all sm:px-3 sm:py-2.5",
                ativo
                  ? "border border-success/40 bg-success/15 text-success shadow-sm"
                  : "border border-transparent text-muted-foreground hover:bg-background/60"
              )}
            >
              <span className="text-[11px] font-bold leading-tight sm:text-sm">
                {PERIODO_LABEL[op]}
              </span>
              <span
                className={cn(
                  "mt-0.5 text-[9px] font-medium leading-tight sm:text-[10px]",
                  ativo ? "text-success/80" : "text-muted-foreground/70"
                )}
              >
                {op === "mensal" ? "Sem desconto" : `${Math.round(PERIODO_DESCONTO[op] * 100)}% OFF`}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid items-stretch gap-6 md:grid-cols-3">
        {PLANOS_VENDA.map((p) => {
          const atual = status === "ativa" && planoEfetivo === p.id;
          const Icon = p.id === "basico" ? BarChart3 : p.id === "profissional" ? Briefcase : Crown;

          return (
            <Card
              key={p.id}
              className={`relative flex h-full flex-col overflow-hidden border-border/50 bg-card/40 transition-all hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5 ${
                p.destaque ? "ring-2 ring-primary shadow-lg shadow-primary/10" : ""
              }`}
            >
              {p.destaque && (
                <div className="absolute right-0 top-0 bg-primary px-3 py-1 text-[10px] font-bold text-primary-foreground uppercase tracking-wider rounded-bl-lg">
                  MAIS ESCOLHIDO
                </div>
              )}

              <CardHeader className="pb-6">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-success/10 shadow-inner">
                  <Icon className="h-6 w-6 text-success" />
                </div>
                <div className="space-y-1">
                  <CardTitle className="text-xl font-bold">{p.nome}</CardTitle>
                  <p className="text-xs text-muted-foreground">{p.resumo}</p>
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-sm font-medium text-muted-foreground">R$</span>
                  <span className="text-4xl font-black text-foreground">
                    {moedaParaCampo(valorDoPeriodo(p.preco, periodo))}
                  </span>
                  <span className="text-sm font-medium text-muted-foreground">
                    {sufixoPeriodo(periodo)}
                  </span>
                </div>

                {periodo !== "mensal" && (
                  <p className="mt-1 text-[11px] font-medium text-success">
                    Equivale a R$ {moedaParaCampo(valorEquivalenteMensal(p.preco, periodo))}/mês •
                    {" "}Economize {Math.round(PERIODO_DESCONTO[periodo] * 100)}%
                  </p>
                )}

                <div className="mt-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                  Até {p.usuarios} {p.usuarios === 1 ? "usuário" : "usuários"} com login · OS ILIMITADAS
                </div>

                {atual && (
                  <Badge className="mt-4 w-fit border-success/30 bg-success/20 text-success hover:bg-success/30">
                    Plano atual
                  </Badge>
                )}
              </CardHeader>

              <CardContent className="flex flex-1 flex-col gap-8">
                <ul className="space-y-3">
                  {p.itens.map((item) => {
                    const isLegacy = item.startsWith("Tudo do ");
                    return (
                      <li key={item} className="flex items-start gap-3 text-sm">
                        <div className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success/20">
                          <Check className="h-2.5 w-2.5 text-success" />
                        </div>
                        <span
                          className={cn(
                            "leading-tight",
                            isLegacy ? "font-bold text-success" : "text-muted-foreground"
                          )}
                        >
                          {isLegacy ? `${item} +` : item}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <Button
                  className={`mt-auto h-11 w-full rounded-xl font-bold shadow-lg transition-all ${
                    p.destaque
                      ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-primary/20"
                      : "border-border/50 bg-background/50 hover:bg-background shadow-black/10"
                  }`}
                  variant={p.destaque ? "default" : "outline"}
                  disabled={!podeContratar || carregando !== null}
                  onClick={() => void iniciarCheckout(p.id)}
                >
                  {carregando === p.id || carregandoContexto ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="mr-2 h-4 w-4" />
                  )}
                  {atual ? "Renovar assinatura" : "Assinar agora"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex flex-col items-center gap-4 py-8 border-t border-border/10">
        <div className="flex items-center gap-6 opacity-40 grayscale transition-all hover:opacity-100 hover:grayscale-0">
          <div className="h-8 w-24 bg-foreground/20 rounded animate-pulse" />
          <div className="h-8 w-24 bg-foreground/20 rounded animate-pulse" />
        </div>
        
        <p className="flex items-start justify-center gap-2 max-w-2xl text-center text-xs text-muted-foreground leading-relaxed">
          <Sparkles className="h-4 w-4 shrink-0 text-primary mt-0.5" />
          <span>
            Pagamento processado pela página segura do Asaas. Os dados são protegidos por criptografia ponta a ponta durante todo o processo de assinatura.
          </span>
        </p>
      </div>

      <Dialog open={dadosDialogAberto} onOpenChange={setDadosDialogAberto}>
        <DialogContent
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="max-h-[90vh] w-[95vw] max-w-[620px] overflow-y-auto border-none bg-white p-0 shadow-2xl dark:bg-[#020D08]"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>Dados de cobrança</DialogTitle>
          </DialogHeader>
          <DadosCobranca
            key={`dados-fixos-${editarDadosCompletos ? "editar" : "completar"}-${dadosDialogAberto}`}
            editarTodos={editarDadosCompletos}
            destacarFaltantes={!editarDadosCompletos}
            onSaved={() => {
              void carregarResumoCobranca();
              setDadosDialogAberto(false);
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog 
        open={checkoutAtivo} 
        onOpenChange={(o) => !processandoPagamento && setCheckoutAtivo(o)}
      >
        <DialogContent 
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            "p-0 overflow-hidden border-none bg-white dark:bg-[#020D08] rounded-[22px] shadow-2xl w-[95vw] max-w-[95vw] sm:w-full",
            etapaCheckout === "pix" ? "sm:max-w-[480px]" : "sm:max-w-[560px]"
          )}
        >
          <div className="max-h-[90vh] overflow-y-auto custom-scrollbar w-full">
            {etapaCheckout === "metodo" ? (
              <div className="p-0">
                <DialogHeader className="mb-0 p-6 sm:p-10 pb-2">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <ShieldCheck className="h-7 w-7" />
                    </div>
                    <div className="flex-1 pt-0.5">
                      <DialogTitle className="text-2xl font-black text-foreground">
                        Assinar plano {PLANOS_VENDA.find(p => p.id === planoEmCheckout)?.nome}
                      </DialogTitle>
                      <p className="text-sm text-muted-foreground font-medium mt-1">
                        Escolha como deseja realizar o pagamento.
                      </p>
                    </div>
                  </div>
                </DialogHeader>

                <div className="grid gap-4 px-6 sm:px-10 pb-4">
                  <button
                    onClick={() => escolherMetodo("pix")}
                    disabled={carregando !== null}
                    className="group relative flex items-center justify-between gap-4 rounded-2xl border border-primary/10 bg-card p-6 text-left transition-all hover:border-primary/40 hover:bg-primary/5 hover:shadow-xl hover:shadow-primary/5"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                        {carregando ? <Loader2 className="h-6 w-6 animate-spin" /> : <QrCode className="h-6 w-6" />}
                      </div>
                      <div>
                        <span className="block text-lg font-bold text-foreground">Pix</span>
                        <span className="block text-xs text-muted-foreground font-medium">Renovação manual todo mês</span>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </button>

                  <button
                    onClick={() => escolherMetodo("cartao")}
                    className="group relative flex items-center justify-between gap-4 rounded-2xl border border-primary/10 bg-card p-6 text-left transition-all hover:border-primary/40 hover:bg-primary/5 hover:shadow-xl hover:shadow-primary/5"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                        <CreditCard className="h-6 w-6" />
                      </div>
                      <div>
                        <span className="block text-lg font-bold text-foreground">Cartão de crédito</span>
                        <span className="block text-xs text-muted-foreground font-medium">Cobrança mensal automática</span>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </button>
                </div>

                <div className="mx-6 sm:mx-10 mb-8 flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-primary/5 text-[10px] font-bold text-primary uppercase tracking-wider text-center">
                  <Lock className="h-2.5 w-2.5 shrink-0" />
                  <span>
                    Pagamento 100% seguro
                    <span className="text-muted-foreground normal-case font-medium ml-1">· Seus dados estão protegidos com criptografia.</span>
                  </span>
                </div>
              </div>
            ) : etapaCheckout === "pix" ? (
              <div className="p-0">
                <DialogHeader className="mb-0 p-6 sm:p-8 pb-2">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <QrCode className="h-7 w-7" />
                    </div>
                    <div className="flex-1 pt-0.5">
                      <DialogTitle className="text-xl font-black text-foreground">
                        Pagamento via Pix
                      </DialogTitle>
                      <p className="text-sm text-muted-foreground font-medium mt-1">
                        Finalize sua assinatura com Pix.
                      </p>
                    </div>
                  </div>
                </DialogHeader>

                <div className="px-6 sm:px-8 pb-8">
                  {pixData ? (
                    <PixCheckout
                      qrImagem={pixData.qrImagem}
                      qrPayload={pixData.qrPayload}
                      valor={pixData.valor}
                      vencimento={pixData.vencimento}
                      planoNome={PLANOS_VENDA.find(p => p.id === planoEmCheckout)?.nome || null}
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center py-20 px-6 space-y-6">
                      <div className="relative">
                        <div className="absolute inset-0 bg-emerald-500/20 rounded-full blur-xl animate-pulse"></div>
                        <Loader2 className="relative h-12 w-12 text-emerald-500 animate-spin" />
                      </div>
                      <div className="text-center space-y-2">
                        <p className="text-base font-bold text-foreground">Gerando cobrança Pix...</p>
                        <p className="text-xs text-muted-foreground max-w-[200px] mx-auto">
                          Aguarde um momento enquanto preparamos seu acesso.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : etapaCheckout === "dados-basicos" ? (
              <div className="p-0">
                <DialogHeader className="mb-0 p-6 sm:p-8 pb-2">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <ShieldCheck className="h-7 w-7" />
                    </div>
                    <div className="flex-1 pt-0.5">
                      <DialogTitle className="text-xl font-black text-foreground">
                        Dados de cobrança
                      </DialogTitle>
                      <p className="text-sm text-muted-foreground font-medium mt-1">
                        Só o que falta para emitir a cobrança. O que já está cadastrado é
                        aproveitado automaticamente.
                      </p>
                    </div>
                  </div>
                </DialogHeader>

                <div className="max-h-[70vh] overflow-y-auto custom-scrollbar px-6 sm:px-8 pb-8">
                  <DadosCobranca
                    key={dadosApenasBasico ? "checkout-dados-pix" : "checkout-dados-completos"}
                    apenasBasico={dadosApenasBasico}
                    destacarFaltantes
                    onStatus={setCobrancaOk}
                    onSaved={() => {
                      void carregarResumoCobranca();
                      const metodo = metodoPendente;
                      setMetodoPendente(null);
                      if (metodo) {
                        void escolherMetodo(metodo);
                      } else {
                        setEtapaCheckout("metodo");
                      }
                    }}
                  />
                </div>

              </div>
            ) : (
              <div className="p-0">
                <DialogHeader className="mb-0 p-6 sm:p-8 pb-2">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <CreditCard className="h-7 w-7" />
                    </div>
                    <div className="flex-1 pt-0.5">
                      <DialogTitle className="text-xl font-black text-foreground sm:text-2xl">
                        Pagamento com cartão
                      </DialogTitle>
                      <p className="text-sm text-muted-foreground font-medium mt-1">
                        Preencha apenas os dados do cartão. Endereço e dados de cobrança já foram carregados.
                      </p>
                    </div>
                  </div>
                </DialogHeader>

                <div className="max-h-[70vh] overflow-y-auto custom-scrollbar px-6 sm:px-8 pb-8">
                  <div className="space-y-6 pt-2">
                    <div className="space-y-6 animate-in fade-in duration-500">
                      <CartaoForm 
                        ref={cartaoFormRef}
                        onSubmit={(data) => planoEmCheckout && handleCartaoSubmit(data, planoEmCheckout)}
                        disabled={processandoPagamento}
                        initialPhone={dadosCobrancaIniciais?.telefone}
                        initialCep={dadosCobrancaIniciais?.cep}
                        initialAddressNumber={dadosCobrancaIniciais?.endereco_numero}
                      />
                      
                      <div className="flex flex-col gap-3">
                        <Button
                          onClick={() => cartaoFormRef.current?.submit()}
                          disabled={processandoPagamento}
                          className="w-full h-12 font-bold text-base rounded-xl shadow-lg shadow-success/20 bg-success text-white hover:bg-success/90 transition-all hover:scale-[1.02] active:scale-[0.98]"
                        >
                          {processandoPagamento ? (
                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                          ) : (
                            <Lock className="mr-2 h-4 w-4" />
                          )}
                          Confirmar assinatura
                        </Button>
                        
                        <p className="mt-1 text-center text-[10px] text-muted-foreground">
                          Ao confirmar, você autoriza a cobrança recorrente{" "}
                          {periodo === "mensal" ? "mensal" : `a cada ${PERIODO_MESES[periodo]} meses`} de{" "}
                          <span className="font-bold text-foreground">
                            {moedaParaCampo(
                              valorDoPeriodo(
                                PLANOS_VENDA.find((p) => p.id === planoEmCheckout)?.preco || 0,
                                periodo
                              )
                            )}
                          </span>{" "}
                          no seu cartão.
                        </p>

                        <div className="flex items-start gap-2 justify-center opacity-60 mt-2">
                          <ShieldCheck className="h-3 w-3 mt-0.5 text-success" />
                          <p className="text-[10px] text-center text-muted-foreground leading-tight">
                            Pagamento processado em ambiente seguro.<br/>
                            Os dados do cartão são criptografados e não são armazenados.
                          </p>
                        </div>

                        <Button
                          variant="ghost"
                          className="w-full text-xs text-muted-foreground mt-2"
                          onClick={() => setEtapaCheckout("metodo")}
                          disabled={processandoPagamento}
                        >
                          Voltar
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
