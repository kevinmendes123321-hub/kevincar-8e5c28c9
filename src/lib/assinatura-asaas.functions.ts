import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PLANOS_COMERCIAIS, valorDoPlano } from "@/lib/precos.server";
import {
  COBRANCA_VAZIA,
  digitos,
  validarCobranca,
  type DadosCobranca,
} from "@/lib/cobranca";
import type { Plano } from "@/lib/planos";
import { normalizarPeriodo, type Periodo } from "@/lib/periodos";
import { CHAVES_UTM } from "@/lib/utmify";

type Ctx = { supabase: any; userId: string; claims: Record<string, unknown> };

export type FormaPagamento = "cartao" | "pix";
const FORMAS: FormaPagamento[] = ["cartao", "pix"];

/** UTMs vindas do navegador (somente as chaves conhecidas, tamanho limitado). */
function parseUtm(valor: unknown): Record<string, string> | null {
  if (!valor || typeof valor !== "object") return null;
  const bruto = valor as Record<string, unknown>;
  const saida: Record<string, string> = {};
  for (const k of CHAVES_UTM) {
    const v = bruto[k];
    if (typeof v === "string" && v.trim()) saida[k] = v.trim().slice(0, 200);
  }
  return Object.keys(saida).length ? saida : null;
}

function parsePlano(entrada: unknown): {
  plano: Plano;
  forma: FormaPagamento;
  periodo: Periodo;
  utm: Record<string, string> | null;
} {
  const e = entrada as { plano?: unknown; forma?: unknown; periodo?: unknown; utm?: unknown } | null;
  const plano = e?.plano;
  if (typeof plano !== "string" || !(PLANOS_COMERCIAIS as string[]).includes(plano)) {
    throw new Error("Plano inválido.");
  }
  const forma = typeof e?.forma === "string" && (FORMAS as string[]).includes(e.forma)
    ? (e.forma as FormaPagamento)
    : "cartao";
  return {
    plano: plano as Plano,
    forma,
    periodo: normalizarPeriodo(e?.periodo),
    utm: parseUtm(e?.utm),
  };
}

/**
 * Organização SEMPRE pela sessão do usuário — nunca por id vindo do frontend.
 * Só o proprietário pode contratar/alterar a assinatura.
 */
async function organizacaoDoDono(ctx: Ctx) {
  const { data: membro } = await ctx.supabase
    .from("organization_members")
    .select("organization_id, role, ativo")
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (!membro?.organization_id) throw new Error("Usuário sem empresa ativa.");
  if (membro.role !== "owner") {
    throw new Error("Somente o proprietário pode contratar a assinatura.");
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: org } = await supabaseAdmin
    .from("organizations")
    .select("id, nome, responsavel, email, telefone, cnpj_digitos, cpf_digitos, cep, endereco, endereco_numero, endereco_complemento, bairro, cidade, uf")
    .eq("id", membro.organization_id)
    .maybeSingle();
  if (!org) throw new Error("Empresa não encontrada.");

  const { data: assinatura } = await supabaseAdmin
    .from("subscriptions")
    .select("id, plano, periodo, status, provedor, provedor_cliente_id, provedor_assinatura_id")
    .eq("organization_id", membro.organization_id)
    .maybeSingle();

  return { org: org as any, assinatura: (assinatura as any) ?? null, supabaseAdmin };
}

/** Origem da própria requisição (nunca uma URL enviada pelo navegador). */
function origemDaRequisicao() {
  const url = new URL(getRequest().url);
  return `${url.protocol}//${url.host}`;
}

/** IP do visitante (obrigatório na Utmify). */
function ipDaRequisicao(): string {
  try {
    const h = getRequest().headers;
    const bruto =
      h.get("cf-connecting-ip") ||
      h.get("x-real-ip") ||
      (h.get("x-forwarded-for") ?? "").split(",")[0] ||
      "";
    return bruto.trim() || "0.0.0.0";
  } catch {
    return "0.0.0.0";
  }
}


/**
 * Gera o checkout hospedado recorrente do Asaas e devolve apenas a URL.
 * NÃO ativa plano, não muda status e não cria cobrança no sistema: o plano só
 * muda quando o pagamento for confirmado (etapa do webhook).
 */
/** Envia o pedido para a Utmify sem interromper o checkout em caso de falha. */
async function registrarPedidoUtmify(entrada: {
  org: string;
  orderId: string;
  plano: Plano;
  periodo: Periodo;
  paymentMethod: string;
  valor: number;
  status: "waiting_payment" | "paid";
  utm?: Record<string, string> | null;
}) {
  try {
    console.log("[utmify] pedido do checkout", {
      orderId: entrada.orderId,
      plano: entrada.plano,
      periodo: entrada.periodo,
      paymentMethod: entrada.paymentMethod,
      status: entrada.status,
      utm_sessao: entrada.utm ? Object.keys(entrada.utm) : [],
    });
    const { enviarPedidoUtmify, dadosUtmifyDaOrg, salvarUtmDaOrg } = await import(
      "@/lib/utmify.server"
    );
    // UTMs da sessão atual têm prioridade e ficam gravadas na empresa.
    const ip = ipDaRequisicao();
    await salvarUtmDaOrg(entrada.org, { ...(entrada.utm ?? {}), _ip: ip });
    const cliente = await dadosUtmifyDaOrg(entrada.org);
    await enviarPedidoUtmify({
      orderId: entrada.orderId,
      status: entrada.status,
      paymentMethod: entrada.paymentMethod,
      valor: entrada.valor,
      produto: {
        id: `${entrada.plano}_${entrada.periodo}`,
        nome: `Gestor Pro ${entrada.plano} (${entrada.periodo})`,
      },
      cliente: { ...cliente, ip },
      utm: entrada.utm ?? cliente.utm,

      pagoEm: entrada.status === "paid" ? new Date() : null,
      org: entrada.org,
      origem: "checkout",
    });

    console.log("[utmify] pedido do checkout finalizado", { orderId: entrada.orderId });
  } catch (e) {
    console.error("[utmify] pedido do checkout falhou", {
      orderId: entrada.orderId,
      erro: e instanceof Error ? e.message : String(e),
    });
  }
}


export const criarCheckoutAssinatura = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parsePlano)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    const { org, assinatura, supabaseAdmin } = await organizacaoDoDono(ctx);

    const {
      criarAssinaturaPix,
      criarCheckoutRecorrente,
      exigirAsaasConfigurado,
      garantirClienteAsaas,
    } = await import("@/lib/assinatura-asaas.server");

    exigirAsaasConfigurado();

    const clienteId = await garantirClienteAsaas(
      org,
      assinatura?.provedor_cliente_id ?? null,
      data.forma !== "pix"
    );

    // Persistência mínima: provedor + cliente. Nada de assinatura/pagamento ainda.
    if (
      assinatura &&
      (assinatura.provedor_cliente_id !== clienteId || assinatura.provedor !== "asaas")
    ) {
      await supabaseAdmin
        .from("subscriptions")
        .update({ provedor: "asaas", provedor_cliente_id: clienteId })
        .eq("id", assinatura.id);
    }

    if (data.forma === "pix") {
      const { assinaturaId, url } = await criarAssinaturaPix({
        org,
        plano: data.plano,
        periodo: data.periodo,
        clienteAsaas: clienteId,
        origem: origemDaRequisicao(),
      });

      // Vincula a assinatura do Asaas imediatamente: ajuda a conciliação e o
      // webhook mesmo que o pagamento demore. Status/plano/datas continuam
      // intocados — a ativação só acontece pelo webhook.
      if (assinatura) {
        await supabaseAdmin
          .from("subscriptions")
          .update({
            provedor: "asaas",
            provedor_cliente_id: clienteId,
            provedor_assinatura_id: assinaturaId,
            metodo_pagamento: "PIX",
            periodo: data.periodo,
          })
          .eq("id", assinatura.id);
      }

      if (!url) {
        throw new Error(
          "A assinatura Pix foi criada, mas a cobrança ainda está sendo gerada. Aguarde alguns instantes e tente novamente.",
        );
      }

      return { url };
    }

    if (assinatura) {
      await supabaseAdmin
        .from("subscriptions")
        .update({ periodo: data.periodo })
        .eq("id", assinatura.id);
    }

    const url = await criarCheckoutRecorrente({
      org,
      plano: data.plano,
      periodo: data.periodo,
      origem: origemDaRequisicao(),
      clienteAsaas: clienteId,
    });

    return { url };
  });

/**
 * Pix nativo: prepara (ou recupera) a cobrança Pix atual do plano e devolve o
 * QR Code oficial do Asaas. Nunca ativa plano — quem ativa é o webhook.
 */
export const prepararPagamentoPix = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parsePlano)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    const { org, assinatura, supabaseAdmin } = await organizacaoDoDono(ctx);

    const { exigirAsaasConfigurado, garantirClienteAsaas } = await import(
      "@/lib/assinatura-asaas.server"
    );
    const { prepararPix } = await import("@/lib/checkout-pix.server");

    exigirAsaasConfigurado();

    const clienteId = await garantirClienteAsaas(
      org,
      assinatura?.provedor_cliente_id ?? null,
      false // Pix não exige endereço
    );

    const pix = await prepararPix({
      org,
      plano: data.plano,
      periodo: data.periodo,
      clienteAsaas: clienteId,
      assinaturaSalva: assinatura?.provedor_assinatura_id ?? null,
    });

    // Vincula provedor/cliente/assinatura imediatamente (conciliação e webhook).
    // Status, plano e datas continuam intocados.
    if (assinatura) {
      await supabaseAdmin
        .from("subscriptions")
        .update({
          provedor: "asaas",
          provedor_cliente_id: clienteId,
          provedor_assinatura_id: pix.assinaturaId,
          metodo_pagamento: "PIX",
          periodo: data.periodo,
        })
        .eq("id", assinatura.id);
    }

    await registrarPedidoUtmify({
      org,
      orderId: pix.cobrancaId,
      plano: data.plano,
      periodo: data.periodo,
      paymentMethod: "pix",
      valor: pix.valor,
      status: pix.pago ? "paid" : "waiting_payment",
      utm: data.utm,
    });

    return {
      cobrancaId: pix.cobrancaId,
      status: pix.status,
      pago: pix.pago,
      valor: pix.valor,
      vencimento: pix.vencimento,
      qrImagem: pix.qrImagem,
      qrPayload: pix.qrPayload,
      invoiceUrl: pix.invoiceUrl,
    };
  });

function parseCobrancaId(entrada: unknown): { cobrancaId: string | null } {
  const v = (entrada as { cobrancaId?: unknown } | null)?.cobrancaId;
  return { cobrancaId: typeof v === "string" && v.length <= 60 ? v : null };
}

/**
 * Situação da assinatura para a tela de checkout. A fonte de verdade da
 * ativação é o webhook (tabela subscriptions); o status da cobrança no Asaas
 * entra apenas como reforço visual.
 */
export const consultarStatusPagamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseCobrancaId)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    const { assinatura } = await organizacaoDoDono(ctx);

    let statusCobrancaAsaas: string | null = null;
    let pagoNoAsaas = false;
    if (data.cobrancaId) {
      try {
        const { statusCobranca } = await import("@/lib/checkout-pix.server");
        const r = await statusCobranca(data.cobrancaId);
        statusCobrancaAsaas = r.status;
        pagoNoAsaas = r.pago;
      } catch {
        statusCobrancaAsaas = null;
      }
    }

    return {
      status: (assinatura?.status as string | null) ?? null,
      plano: (assinatura?.plano as Plano | null) ?? null,
      ativo: assinatura?.status === "ativa",
      statusCobranca: statusCobrancaAsaas,
      pagoNoAsaas,
    };
  });




/** Apenas normaliza a entrada. A validação acontece no handler para
 *  conseguirmos devolver erro por campo em vez de uma exceção genérica. */
function parseCobranca(entrada: unknown): DadosCobranca & { apenasBasico: boolean } {
  const raiz = (entrada as { dados?: Record<string, unknown>; apenasBasico?: unknown } | null) ?? {};
  const e = raiz.dados ?? {};
  const texto = (k: keyof DadosCobranca, max = 120) =>
    String((e as Record<string, unknown>)[k] ?? "").trim().slice(0, max);
  return {
    ...COBRANCA_VAZIA,
    responsavel: texto("responsavel", 100),
    documento: digitos(texto("documento", 20)),
    email: texto("email", 120).toLowerCase(),
    telefone: digitos(texto("telefone", 20)),
    cep: digitos(texto("cep", 12)),
    endereco: texto("endereco"),
    endereco_numero: texto("endereco_numero", 20),
    endereco_complemento: texto("endereco_complemento", 60),
    bairro: texto("bairro", 60),
    cidade: texto("cidade", 60),
    uf: texto("uf", 2).toUpperCase(),
    apenasBasico: raiz.apenasBasico === true,
  };
}


type ErrosCobranca = Partial<Record<keyof DadosCobranca, string>>;

/** Traduz o erro do banco para mensagem legível + campo culpado. */
function traduzirErroBanco(err: {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
}): { mensagem: string; erros: ErrosCobranca } {
  const alvo = `${err.message ?? ""} ${err.details ?? ""}`.toLowerCase();
  const codigo = err.code ?? "";

  if (codigo === "23505") {
    if (alvo.includes("cnpj_digitos")) {
      const m = "Este CNPJ já está cadastrado em outra empresa.";
      return { mensagem: m, erros: { documento: m } };
    }
    if (alvo.includes("cpf_digitos")) {
      const m = "Este CPF já está cadastrado em outra empresa.";
      return { mensagem: m, erros: { documento: m } };
    }
  }
  if (codigo === "23514") {
    if (alvo.includes("cep_formato")) {
      const m = "Informe um CEP válido com 8 dígitos.";
      return { mensagem: m, erros: { cep: m } };
    }
    if (alvo.includes("uf_formato")) {
      const m = "Informe uma UF válida.";
      return { mensagem: m, erros: { uf: m } };
    }
    if (alvo.includes("documento_tipo")) {
      const m = "Informe um CPF ou CNPJ válido.";
      return { mensagem: m, erros: { documento: m } };
    }
  }
  return {
    mensagem: `Não foi possível salvar (código ${codigo || "desconhecido"}). Tente novamente ou envie este código ao suporte.`,
    erros: {},
  };
}

/** Dados de cobrança atuais da empresa (somente o proprietário). */
export const obterDadosCobranca = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { org } = await organizacaoDoDono(context as unknown as Ctx);
    const dados: DadosCobranca = {
      responsavel: org.responsavel ?? "",
      documento: org.cnpj_digitos || org.cpf_digitos || "",
      email: org.email ?? "",
      telefone: org.telefone ?? "",
      cep: org.cep ?? "",
      endereco: org.endereco ?? "",
      endereco_numero: org.endereco_numero ?? "",
      endereco_complemento: org.endereco_complemento ?? "",
      bairro: org.bairro ?? "",
      cidade: org.cidade ?? "",
      uf: org.uf ?? "",
    };
    return { dados, nome: org.nome as string };
  });

/** Salva os dados de cobrança da empresa (somente o proprietário). */
export const salvarDadosCobranca = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseCobranca)
  .handler(async ({ data, context }) => {
    const { org, supabaseAdmin } = await organizacaoDoDono(context as unknown as Ctx);

    // Modo básico (Pix / conclusão de cadastro): só valida titular, documento,
    // e-mail e telefone. O endereço continua obrigatório no cartão.
    const todos = validarCobranca(data) as ErrosCobranca;
    const basicos: (keyof DadosCobranca)[] = ["responsavel", "documento", "email", "telefone"];
    const invalidos = (
      data.apenasBasico
        ? Object.fromEntries(
            Object.entries(todos).filter(([k]) => basicos.includes(k as keyof DadosCobranca)),
          )
        : todos
    ) as ErrosCobranca;

    if (Object.keys(invalidos).length) {
      return {
        ok: false as const,
        mensagem: "Revise os campos destacados.",
        erros: invalidos,
      };
    }

    const doc = data.documento;
    const ehCnpj = doc.length === 14;
    const atualizacao: Record<string, unknown> = {
      responsavel: data.responsavel,
      email: data.email,
      telefone: data.telefone,
      documento_tipo: ehCnpj ? "cnpj" : "cpf",
      // cnpj_digitos / cpf_digitos sao colunas geradas: gravamos os campos base.
      cnpj: ehCnpj ? doc : null,
      cpf: ehCnpj ? null : doc,
    };

    // No modo básico só gravamos endereço se o usuário tiver informado algo,
    // para nunca apagar o endereço já cadastrado de contas antigas.
    const gravarEndereco = !data.apenasBasico || Boolean(data.cep || data.endereco);
    if (gravarEndereco) {
      atualizacao["cep"] = data.cep;
      atualizacao["endereco"] = data.endereco;
      atualizacao["endereco_numero"] = data.endereco_numero;
      atualizacao["endereco_complemento"] = data.endereco_complemento || null;
      atualizacao["bairro"] = data.bairro;
      atualizacao["cidade"] = data.cidade;
      atualizacao["uf"] = data.uf;
    }

    const { error } = await supabaseAdmin
      .from("organizations")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update(atualizacao as any)
      .eq("id", org.id);
    if (error) {
      console.error("[cobranca] falha ao atualizar organizations", {
        organization_id: org.id,
        code: (error as any).code,
        message: error.message,
        details: (error as any).details,
        hint: (error as any).hint,
      });

      const t = traduzirErroBanco(error as any);
      return { ok: false as const, mensagem: t.mensagem, erros: t.erros };
    }
    return { ok: true as const, mensagem: "", erros: {} as ErrosCobranca };
  });

function parseCheckoutCartao(entrada: unknown): {
  plano: Plano;
  periodo: Periodo;
  utm: Record<string, string> | null;
  cartao: {
    holderName: string;
    number: string;
    expiryMonth: string;
    expiryYear: string;
    ccv: string;
    cep?: string;
    addressNumber?: string;
    phone?: string;
    endereco?: string;
    bairro?: string;
    cidade?: string;
    uf?: string;
  };
} {
  const e = entrada as {
    plano?: unknown;
    periodo?: unknown;
    utm?: unknown;
    cartao?: Record<string, unknown>;
  } | null;
  const plano = e?.plano;
  if (typeof plano !== "string" || !(PLANOS_COMERCIAIS as string[]).includes(plano)) {
    throw new Error("Plano inválido.");
  }
  const c = e?.cartao;
  if (!c || typeof c !== "object") throw new Error("Dados do cartão ausentes.");

  const texto = (v: unknown) => String(v ?? "").trim();

  return {
    plano: plano as Plano,
    periodo: normalizarPeriodo(e?.periodo),
    utm: parseUtm(e?.utm),
    cartao: {
      holderName: texto(c["holderName"]),
      number: digitos(c["number"]),
      expiryMonth: digitos(c["expiryMonth"]),
      expiryYear: digitos(c["expiryYear"]),
      ccv: digitos(c["ccv"]),
      cep: digitos(c["cep"]),
      addressNumber: texto(c["addressNumber"]),
      phone: digitos(c["phone"]),
      endereco: texto(c["endereco"]),
      bairro: texto(c["bairro"]),
      cidade: texto(c["cidade"]),
      uf: texto(c["uf"]),
    },
  };
}

/**
 * Checkout transparente via cartão: processa a assinatura e devolve o status.
 */
export const confirmarPagamentoCartao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseCheckoutCartao)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    const { org, assinatura, supabaseAdmin } = await organizacaoDoDono(ctx);

    const {
      exigirAsaasConfigurado,
      garantirClienteAsaas,
      processarPagamentoCartao,
    } = await import("@/lib/assinatura-asaas.server");

    exigirAsaasConfigurado();

    const clienteId = await garantirClienteAsaas(
      org,
      assinatura?.provedor_cliente_id ?? null,
    );

    const res = await processarPagamentoCartao({
      org,
      plano: data.plano,
      periodo: data.periodo,
      clienteAsaas: clienteId,
      cartao: data.cartao,
      origem: origemDaRequisicao(),
    });

    // Vincula a assinatura imediatamente.
    if (assinatura) {
      await supabaseAdmin
        .from("subscriptions")
        .update({
          provedor: "asaas",
          provedor_cliente_id: clienteId,
          provedor_assinatura_id: res.assinaturaId,
          metodo_pagamento: "CREDIT_CARD",
          periodo: data.periodo,
        })
        .eq("id", assinatura.id);
    }

    const aprovadoCartao = ["ACTIVE", "RECEIVED", "CONFIRMED"].includes(res.status);
    await registrarPedidoUtmify({
      org,
      orderId: res.assinaturaId,
      plano: data.plano,
      periodo: data.periodo,
      paymentMethod: "credit_card",
      valor: valorDoPlano(data.plano, data.periodo),
      status: aprovadoCartao ? "paid" : "waiting_payment",
      utm: data.utm,
    });

    return {
      assinaturaId: res.assinaturaId,
      status: res.status,
      aprovado: ["ACTIVE", "RECEIVED", "CONFIRMED"].includes(res.status),
    };
  });

