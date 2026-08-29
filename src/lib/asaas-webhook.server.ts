/**
 * Processamento dos webhooks do Asaas — SERVER ONLY.
 *
 * Regras:
 * - nada é processado antes da validação do token (feita na rota);
 * - todo evento é registrado uma única vez (idempotência por event_id);
 * - valores e planos NUNCA vêm do navegador: são conferidos com precos.server;
 * - nenhum dado é apagado: cancelamento/estorno só mudam status e histórico.
 */
import { PLANOS_VALIDOS, valorDoPlano } from "@/lib/precos.server";
import { PERIODOS, PERIODO_LABEL, normalizarPeriodo } from "@/lib/periodos";
import type { Plano } from "@/lib/planos";
import { PLANO_LABEL } from "@/lib/planos";

const CARENCIA_DIAS = 3;

type Json = Record<string, unknown>;

export type ResultadoWebhook = {
  status: number;
  corpo: string;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Campos que nunca precisamos guardar (dados pessoais/financeiros sensíveis). */
const CAMPOS_SENSIVEIS = new Set([
  "creditCard",
  "creditCardToken",
  "creditCardNumber",
  "creditCardHolderInfo",
  "creditCardBrand",
  "holderName",
  "number",
  "ccv",
  "cpfCnpj",
  "postalCode",
  "phone",
  "mobilePhone",
  "email",
  "invoiceUrl",
  "bankSlipUrl",
  "transactionReceiptUrl",
  "encodedImage",
  "payload",
  "pixQrCodeId",
  "authorizationCode",
  "accessToken",
  "apiKey",
]);

/** Remove dados sensíveis antes de armazenar o payload do evento. */
export function sanitizarPayload(valor: unknown, nivel = 0): unknown {
  if (nivel > 6) return null;
  if (Array.isArray(valor)) return valor.slice(0, 50).map((v) => sanitizarPayload(v, nivel + 1));
  if (valor && typeof valor === "object") {
    const saida: Json = {};
    for (const [k, v] of Object.entries(valor as Json)) {
      if (CAMPOS_SENSIVEIS.has(k)) continue;
      saida[k] = sanitizarPayload(v, nivel + 1);
    }
    return saida;
  }
  return valor;
}

function texto(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function numero(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

function dataIso(v: unknown): string | null {
  const s = texto(v);
  if (!s) return null;
  const d = s.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
}

/** Ambiente configurado no backend (sandbox por padrão). */
function ambienteAtual(): string {
  return process.env["ASAAS_ENV"] === "production" ? "production" : "sandbox";
}

function hoje(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Plano da cobrança: só a partir do externalReference "<org>:<plano>" ou de um
 * campo explícito. Nunca aceita nome de plano livre vindo do payload.
 */
export function planoDoEvento(...refs: Array<string | null>): Plano | null {
  for (const ref of refs) {
    if (!ref) continue;
    for (const parte of ref.split(/[:|;,\s]/)) {
      const p = parte.trim().toLowerCase();
      if ((PLANOS_VALIDOS as string[]).includes(p)) return p as Plano;
    }
  }
  return null;
}

function orgDoExternalReference(ref: string | null): string | null {
  if (!ref) return null;
  const primeiro = ref.split(":")[0]?.trim() ?? "";
  return UUID_RE.test(primeiro) ? primeiro : null;
}

type Admin = Awaited<
  typeof import("@/integrations/supabase/client.server")
>["supabaseAdmin"];

async function admin(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

type Localizacao = {
  organization_id: string;
  assinatura: any;
  origem: string;
  /** externalReference resolvido (pode conter ":plano"). */
  referencia: string | null;
};

/** Empresa existente + assinatura (quando houver). Valida sempre no banco. */
async function porOrgId(
  db: Admin,
  orgId: string,
  origem: string,
  referencia: string | null,
): Promise<Localizacao | null> {
  const { data: org } = await db
    .from("organizations")
    .select("id")
    .eq("id", orgId)
    .maybeSingle();
  if (!org?.id) return null;
  const { data: sub } = await db
    .from("subscriptions")
    .select("*")
    .eq("organization_id", org.id)
    .maybeSingle();
  return { organization_id: org.id, assinatura: sub ?? null, origem, referencia };
}

/** Busca no Asaas sem quebrar o processamento quando a API falha. */
async function buscarNoAsaas<T>(caminho: string): Promise<T | null> {
  try {
    const { asaasGet } = await import("@/lib/asaas.server");
    return await asaasGet<T>(caminho);
  } catch {
    return null;
  }
}

/**
 * Cascata de identificação da organização do evento:
 * 1. externalReference do pagamento/assinatura recebido;
 * 2. externalReference da assinatura consultada na API;
 * 3. externalReference do cliente consultado na API;
 * 4. provedor_assinatura_id / provedor_cliente_id já salvos;
 * 5. CPF/CNPJ do cliente — somente com correspondência única.
 */
async function resolverOrganizacao(
  db: Admin,
  dados: {
    externalReference: string | null;
    assinaturaId: string | null;
    clienteId: string | null;
  },
): Promise<Localizacao | null> {
  // 1. referência do próprio evento
  const orgRef = orgDoExternalReference(dados.externalReference);
  if (orgRef) {
    const achado = await porOrgId(db, orgRef, "referencia_evento", dados.externalReference);
    if (achado) return achado;
  }

  // 2. referência da assinatura no Asaas
  let assinaturaAsaas: Json | null = null;
  if (dados.assinaturaId) {
    assinaturaAsaas = await buscarNoAsaas<Json>(`/subscriptions/${dados.assinaturaId}`);
    const ref = texto(assinaturaAsaas?.["externalReference"]);
    const org = orgDoExternalReference(ref);
    if (org) {
      const achado = await porOrgId(db, org, "referencia_assinatura", ref);
      if (achado) return achado;
    }
  }

  // 3. referência do cliente no Asaas
  const clienteId = dados.clienteId ?? texto(assinaturaAsaas?.["customer"]);
  let clienteAsaas: Json | null = null;
  if (clienteId) {
    clienteAsaas = await buscarNoAsaas<Json>(`/customers/${clienteId}`);
    const ref = texto(clienteAsaas?.["externalReference"]);
    const org = orgDoExternalReference(ref);
    if (org) {
      const achado = await porOrgId(db, org, "referencia_cliente", ref);
      if (achado) return achado;
    }
  }

  // 4. ids do provedor já gravados na assinatura
  if (dados.assinaturaId) {
    const { data: sub } = await db
      .from("subscriptions")
      .select("*")
      .eq("provedor_assinatura_id", dados.assinaturaId)
      .maybeSingle();
    if (sub) {
      return {
        organization_id: sub.organization_id,
        assinatura: sub,
        origem: "provedor_assinatura_id",
        referencia: null,
      };
    }
  }

  if (clienteId) {
    const { data: sub } = await db
      .from("subscriptions")
      .select("*")
      .eq("provedor_cliente_id", clienteId)
      .maybeSingle();
    if (sub) {
      return {
        organization_id: sub.organization_id,
        assinatura: sub,
        origem: "provedor_cliente_id",
        referencia: null,
      };
    }
  }

  // 5. CPF/CNPJ — só aceita quando houver exatamente uma empresa correspondente
  const documento = (texto(clienteAsaas?.["cpfCnpj"]) ?? "").replace(/\D/g, "");
  if (documento.length === 11 || documento.length === 14) {
    const coluna = documento.length === 14 ? "cnpj_digitos" : "cpf_digitos";
    const { data: orgs } = await db
      .from("organizations")
      .select("id")
      .eq(coluna, documento)
      .limit(2);
    if (orgs && orgs.length === 1 && orgs[0]?.id) {
      const achado = await porOrgId(db, orgs[0].id, "documento", null);
      if (achado) return achado;
    }
  }

  // 6. e-mail do cliente no Asaas — também só com correspondência única
  const email = (texto(clienteAsaas?.["email"]) ?? "").trim().toLowerCase();
  if (email) {
    const { data: orgs } = await db
      .from("organizations")
      .select("id")
      .ilike("email", email)
      .limit(2);
    if (orgs && orgs.length === 1 && orgs[0]?.id) {
      const achado = await porOrgId(db, orgs[0].id, "email_cliente", null);
      if (achado) return achado;
    }
  }

  return null;
}

/** True quando o externalReference aponta para uma empresa que não existe mais. */
async function referenciaOrfa(db: Admin, referencia: string | null): Promise<boolean> {
  const orgRef = orgDoExternalReference(referencia);
  if (!orgRef) return false;
  const { data } = await db.from("organizations").select("id").eq("id", orgRef).maybeSingle();
  return !data?.id;
}


/**
 * Detecta evento vindo do ambiente errado (sandbox x produção): os ids do
 * Asaas só existem na conta do ambiente atual, então um 404 na consulta
 * indica que o evento pertence ao outro ambiente.
 */
async function ehDeOutroAmbiente(dados: {
  assinaturaId: string | null;
  clienteId: string | null;
}): Promise<boolean> {
  const alvo = dados.clienteId
    ? `/customers/${dados.clienteId}`
    : dados.assinaturaId
      ? `/subscriptions/${dados.assinaturaId}`
      : null;
  if (!alvo) return false;
  try {
    const { asaasGet, asaasConfigurado } = await import("@/lib/asaas.server");
    if (!asaasConfigurado()) return false;
    await asaasGet<Json>(alvo);
    return false;
  } catch (e) {
    const status = (e as { status?: number | null } | null)?.status ?? null;
    return status === 404;
  }
}

async function historico(
  db: Admin,
  entrada: {
    organization_id: string;
    acao: string;
    detalhes: string;
    plano_anterior?: string | null;
    plano_novo?: string | null;
    status_anterior?: string | null;
    status_novo?: string | null;
  },
) {
  await db.from("subscription_history").insert({
    organization_id: entrada.organization_id,
    acao: entrada.acao,
    detalhes: entrada.detalhes,
    plano_anterior: (entrada.plano_anterior ?? null) as any,
    plano_novo: (entrada.plano_novo ?? null) as any,
    status_anterior: (entrada.status_anterior ?? null) as any,
    status_novo: (entrada.status_novo ?? null) as any,
  });
}

/**
 * Purchase da Meta — enviado EXCLUSIVAMENTE aqui, pelo servidor, quando o
 * pagamento é confirmado pelo Asaas. O event_id é determinístico (id da
 * cobrança), então reprocessar o webhook não duplica a conversão.
 * CPF/CNPJ nunca é enviado à Meta.
 */
async function metaCompra(
  org: string,
  cobrancaId: string,
  plano: Plano,
  periodo: string,
  valor: number,
  quando: Date,
) {
  try {
    const { enviarEventoMeta, eventIdCompra } = await import("@/lib/meta-capi.server");
    const { dadosUtmifyDaOrg } = await import("@/lib/utmify.server");
    const cliente = await dadosUtmifyDaOrg(org);
    await enviarEventoMeta({
      eventName: "Purchase",
      eventId: eventIdCompra(cobrancaId),
      actionSource: "system_generated",
      eventTime: quando,
      usuario: {
        email: cliente.email,
        telefone: cliente.telefone,
        nome: cliente.nome,
        externalId: org,
        ip: cliente.ip,
      },
      customData: {
        value: valor,
        currency: "BRL",
        content_name: `Gestor Pro ${plano} (${periodo})`,
        content_ids: [`${plano}_${periodo}`],
        content_type: "product",
        plano,
        periodo,
        transaction_id: cobrancaId,
        order_id: cobrancaId,
      },
    });
  } catch (e) {
    console.error("[meta-capi] falha no Purchase do webhook", {
      cobrancaId,
      erro: e instanceof Error ? e.message : String(e),
    });
  }
}

/* -------------------------------------------------------------------------- */
/* Handlers por evento                                                        */
/* -------------------------------------------------------------------------- */

/** Espelha o pedido na Utmify (não interrompe o processamento do webhook). */
async function utmifyPedido(
  org: string,
  cobrancaId: string,
  plano: Plano,
  periodo: string,
  valor: number,
  metodo: string | null,
  status: "paid" | "refunded",
  quando: Date,
) {
  try {
    console.log("[utmify] espelhando pedido do webhook", {
      orderId: cobrancaId,
      status,
      metodo,
      valor,
      plano,
      periodo,
    });
    const { enviarPedidoUtmify, dadosUtmifyDaOrg } = await import("@/lib/utmify.server");
    const cliente = await dadosUtmifyDaOrg(org);
    await enviarPedidoUtmify({
      orderId: cobrancaId,
      status,
      paymentMethod: metodo === "PIX" ? "pix" : metodo === "BOLETO" ? "boleto" : "credit_card",
      valor,
      produto: { id: `${plano}_${periodo}`, nome: `Gestor Pro ${plano} (${periodo})` },
      cliente,
      utm: cliente.utm,
      pagoEm: status === "paid" ? quando : null,
      org,
      origem: "webhook",
    });

    console.log("[utmify] webhook finalizado", { orderId: cobrancaId, status });
  } catch (e) {
    console.error("[utmify] webhook falhou", {
      orderId: cobrancaId,
      erro: e instanceof Error ? e.message : String(e),
    });
  }

}

async function pagamentoConfirmado(
  db: Admin,
  org: string,
  assinatura: any,
  pgto: Json,
  referencia: string | null,
) {
  const cobrancaId = texto(pgto["id"]);
  if (!cobrancaId) throw new Error("cobranca_sem_id");

  // O plano pode vir da referência do pagamento ou da referência resolvida na
  // cascata (assinatura/cliente); em último caso, do plano já contratado.
  const plano =
    planoDoEvento(texto(pgto["externalReference"]), referencia) ??
    ((assinatura?.plano ?? null) as Plano | null);
  if (!plano) throw new Error("plano_nao_identificado");

  // O valor pago precisa bater com o plano em algum dos períodos vendidos
  // (mensal, trimestral, semestral ou anual). O período reconhecido é o que
  // fica registrado na assinatura.
  const recebido = numero(pgto["value"]);
  const periodoPago = recebido === null
    ? null
    : (PERIODOS.find((p) => Math.abs(recebido - valorDoPlano(plano, p)) <= 0.01) ?? null);
  if (!periodoPago) throw new Error("valor_divergente_do_plano");
  const esperado = valorDoPlano(plano, periodoPago);

  const pagoEm = dataIso(pgto["paymentDate"]) ?? dataIso(pgto["confirmedDate"]) ?? hoje();
  const vencimento = dataIso(pgto["dueDate"]);
  const assinaturaId = texto(pgto["subscription"]);
  const metodo = texto(pgto["billingType"]);

  // UNIQUE(provedor_pagamento_id) impede receita duplicada.
  const { error: erroPag } = await db.from("assinatura_pagamentos").insert({
    organization_id: org,
    valor: esperado,
    data_pagamento: pagoEm,
    competencia: `${pagoEm.slice(0, 7)}-01`,
    plano,
    forma: metodo ?? "CREDIT_CARD",
    observacao: "Pagamento confirmado pelo Asaas",
    provedor_pagamento_id: cobrancaId,
    status: "confirmado",
  });
  if (erroPag && !String(erroPag.message).includes("duplicate key")) throw erroPag;

  // Próxima cobrança: sempre data absoluta informada pelo Asaas.
  let proxima: string | null = null;
  if (assinaturaId) {
    try {
      const { asaasGet } = await import("@/lib/asaas.server");
      const s = await asaasGet<Json>(`/subscriptions/${assinaturaId}`);
      proxima = dataIso(s?.["nextDueDate"]);
    } catch {
      proxima = null;
    }
  }

  const statusAnterior = assinatura?.status ?? null;
  const planoAnterior = assinatura?.plano ?? null;

  const patch: Json = {
    provedor: "asaas",
    plano,
    periodo: periodoPago,
    status: "ativa",
    valor_mensal: esperado,
    status_pagamento: "confirmado",
    ultimo_pagamento_em: pagoEm,
    cancelada_em: null,
  };
  if (metodo) patch["metodo_pagamento"] = metodo;
  if (assinaturaId) patch["provedor_assinatura_id"] = assinaturaId;
  if (vencimento) patch["data_vencimento"] = vencimento;
  if (proxima) patch["proxima_cobranca"] = proxima;
  if (!assinatura || statusAnterior !== "ativa") patch["data_inicio"] = pagoEm;

  if (assinatura) {
    await db.from("subscriptions").update(patch as any).eq("id", assinatura.id);
  } else {
    await db.from("subscriptions").insert({ organization_id: org, ...patch } as any as never);
  }

  // No cartão o pedido foi criado na Utmify com o id da assinatura; no Pix,
  // com o id da cobrança. Mantemos o mesmo id para atualizar (e não duplicar).
  const pedidoUtmifyId = metodo === "CREDIT_CARD" && assinaturaId ? assinaturaId : cobrancaId;
  await utmifyPedido(org, pedidoUtmifyId, plano, periodoPago, esperado, metodo, "paid", new Date(`${pagoEm}T12:00:00Z`));
  await metaCompra(org, pedidoUtmifyId, plano, periodoPago, esperado, new Date(`${pagoEm}T12:00:00Z`));

  await historico(db, {
    organization_id: org,
    acao: "pagamento_confirmado",
    detalhes: `Pagamento confirmado no Asaas (${cobrancaId}).`,
    plano_anterior: planoAnterior,
    plano_novo: plano,
    status_anterior: statusAnterior,
    status_novo: "ativa",
  });

  await avisarPorEmail(db, org, "confirmado", {
    plano,
    periodo: periodoPago,
    valor: esperado,
    validoAte: proxima ?? vencimento,
  });
}

/** Avisa o responsável da empresa por e-mail (efeito colateral: nunca lança). */
async function avisarPorEmail(
  db: Admin,
  org: string,
  tipo: "confirmado" | "vencido" | "estornado",
  dados: { plano?: string | null; periodo?: string | null; valor?: number | null; validoAte?: string | null },
) {
  try {
    const { data: empresa } = await db.from("organizations").select("nome, email").eq("id", org).maybeSingle();
    const destino = (empresa?.email ?? "").trim();
    if (!destino) return;

    const { emailAssinatura } = await import("@/lib/email/templates");
    const { enviarEmail } = await import("@/lib/email/resend.server");
    const conteudo = emailAssinatura(tipo, {
      empresa: empresa?.nome ?? "sua empresa",
      plano: dados.plano ? (PLANO_LABEL[dados.plano as Plano] ?? dados.plano) : null,
      periodo: dados.periodo ? PERIODO_LABEL[normalizarPeriodo(dados.periodo)] : null,
      valor: dados.valor ?? null,
      validoAte: dados.validoAte
        ? new Date(`${dados.validoAte}T12:00:00Z`).toLocaleDateString("pt-BR")
        : null,
    });
    await enviarEmail({
      para: destino,
      assunto: conteudo.assunto,
      html: conteudo.html,
      texto: conteudo.texto,
    });
  } catch (e) {
    console.error("[email] aviso de assinatura não enviado:", e);
  }
}

async function pagamentoVencido(db: Admin, org: string, assinatura: any, pgto: Json) {
  const vencimento = dataIso(pgto["dueDate"]);
  const patch: Json = { status_pagamento: "vencido" };
  if (vencimento) patch["data_vencimento"] = vencimento;

  if (assinatura) await db.from("subscriptions").update(patch as any).eq("id", assinatura.id);

  await historico(db, {
    organization_id: org,
    acao: "pagamento_vencido",
    detalhes: `Pagamento vencido no Asaas. Carência de ${CARENCIA_DIAS} dias antes da suspensão.`,
    plano_anterior: assinatura?.plano ?? null,
    plano_novo: assinatura?.plano ?? null,
    status_anterior: assinatura?.status ?? null,
    status_novo: assinatura?.status ?? null,
  });

  await avisarPorEmail(db, org, "vencido", {
    plano: assinatura?.plano ?? null,
    periodo: assinatura?.periodo ?? null,
    valor: numero(pgto["value"]),
    validoAte: vencimento,
  });

  // Se a carência já estourou (evento atrasado), aplica imediatamente.
  await db.rpc("sincronizar_vencimento_assinatura", { _org: org });
}

async function pagamentoExcluido(db: Admin, org: string, assinatura: any, pgto: Json) {
  const cobrancaId = texto(pgto["id"]);
  if (cobrancaId) {
    await db
      .from("assinatura_pagamentos")
      .update({ status: "cancelado", observacao: "Cobrança excluída no Asaas" })
      .eq("provedor_pagamento_id", cobrancaId);
  }
  if (assinatura && assinatura.status_pagamento === "vencido") {
    await db
      .from("subscriptions")
      .update({ status_pagamento: "pendente" })
      .eq("id", assinatura.id);
  }
  await historico(db, {
    organization_id: org,
    acao: "pagamento_excluido",
    detalhes: `Cobrança excluída no Asaas${cobrancaId ? ` (${cobrancaId})` : ""}. Nenhum dado removido.`,
    plano_anterior: assinatura?.plano ?? null,
    plano_novo: assinatura?.plano ?? null,
    status_anterior: assinatura?.status ?? null,
    status_novo: assinatura?.status ?? null,
  });
}

async function pagamentoEstornado(db: Admin, org: string, assinatura: any, pgto: Json) {
  const cobrancaId = texto(pgto["id"]);
  if (cobrancaId) {
    // A linha permanece: apenas marcada como estornada.
    await db
      .from("assinatura_pagamentos")
      .update({ status: "estornado", observacao: "Pagamento estornado no Asaas" })
      .eq("provedor_pagamento_id", cobrancaId);

    const planoRef = (assinatura?.plano ?? null) as Plano | null;
    if (planoRef) {
      await utmifyPedido(
        org,
        cobrancaId,
        planoRef,
        String(assinatura?.periodo ?? "mensal"),
        numero(pgto["value"]) ?? valorDoPlano(planoRef, assinatura?.periodo ?? "mensal"),
        texto(pgto["billingType"]),
        "refunded",
        new Date(),
      );
    }
  }

  // Só marca como pendente se não houver outro pagamento confirmado cobrindo o período.
  const { data: validos } = await db
    .from("assinatura_pagamentos")
    .select("id, data_pagamento")
    .eq("organization_id", org)
    .eq("status", "confirmado")
    .order("data_pagamento", { ascending: false })
    .limit(1);

  if (assinatura && (!validos || validos.length === 0)) {
    await db
      .from("subscriptions")
      .update({ status_pagamento: "estornado" })
      .eq("id", assinatura.id);
  }

  await historico(db, {
    organization_id: org,
    acao: "pagamento_estornado",
    detalhes: `Pagamento estornado no Asaas${cobrancaId ? ` (${cobrancaId})` : ""}.`,
    plano_anterior: assinatura?.plano ?? null,
    plano_novo: assinatura?.plano ?? null,
    status_anterior: assinatura?.status ?? null,
    status_novo: assinatura?.status ?? null,
  });

  await avisarPorEmail(db, org, "estornado", {
    plano: assinatura?.plano ?? null,
    periodo: assinatura?.periodo ?? null,
    valor: numero(pgto["value"]),
  });
}

async function assinaturaSincronizar(
  db: Admin,
  org: string,
  assinatura: any,
  ass: Json,
  encerrar: boolean,
  evento: string,
) {
  const assinaturaId = texto(ass["id"]);
  const patch: Json = { provedor: "asaas" };
  if (assinaturaId) patch["provedor_assinatura_id"] = assinaturaId;
  const proxima = dataIso(ass["nextDueDate"]);
  if (proxima && !encerrar) patch["proxima_cobranca"] = proxima;

  let statusNovo = assinatura?.status ?? null;
  if (encerrar && assinatura && assinatura.status !== "cancelada") {
    patch["status"] = "cancelada";
    patch["cancelada_em"] = new Date().toISOString();
    statusNovo = "cancelada";
  }

  if (assinatura) await db.from("subscriptions").update(patch as any).eq("id", assinatura.id);

  await historico(db, {
    organization_id: org,
    acao: encerrar ? "assinatura_encerrada" : "assinatura_sincronizada",
    detalhes: `Evento ${evento} recebido do Asaas. Nenhum dado da empresa foi removido.`,
    plano_anterior: assinatura?.plano ?? null,
    plano_novo: assinatura?.plano ?? null,
    status_anterior: assinatura?.status ?? null,
    status_novo: statusNovo,
  });
}

/* -------------------------------------------------------------------------- */
/* Entrada                                                                    */
/* -------------------------------------------------------------------------- */

const EVENTOS_PAGAMENTO = new Set([
  "PAYMENT_CONFIRMED",
  "PAYMENT_RECEIVED",
  "PAYMENT_OVERDUE",
  "PAYMENT_DELETED",
  "PAYMENT_REFUNDED",
]);

const EVENTOS_ASSINATURA = new Set([
  "SUBSCRIPTION_CREATED",
  "SUBSCRIPTION_UPDATED",
  "SUBSCRIPTION_INACTIVATED",
  "SUBSCRIPTION_DELETED",
]);

/**
 * Processa um webhook já autenticado. Sempre grava o evento primeiro
 * (idempotência) e só então executa as mutações.
 */
export async function processarWebhookAsaas(bruto: unknown): Promise<ResultadoWebhook> {
  const corpo = (bruto ?? {}) as Json;
  const evento = texto(corpo["event"]);
  const eventId = texto(corpo["id"]) ?? (evento ? `${evento}:${Date.now()}` : null);
  if (!evento || !eventId) return { status: 400, corpo: "evento invalido" };

  const db = await admin();

  const { error: erroInsercao } = await db.from("asaas_webhook_eventos").insert({
    event_id: eventId,
    evento,
    payload: sanitizarPayload(corpo) as any,
  });

  if (erroInsercao) {
    // Índice único em event_id → evento repetido, não reprocessa.
    if (String(erroInsercao.code) === "23505") {
      return { status: 200, corpo: "evento ja processado" };
    }
    return { status: 500, corpo: "falha ao registrar evento" };
  }

  const finalizar = async (erro: string | null) => {
    await db
      .from("asaas_webhook_eventos")
      .update({ processado_em: new Date().toISOString(), erro })
      .eq("event_id", eventId);
  };

  try {
    if (!EVENTOS_PAGAMENTO.has(evento) && !EVENTOS_ASSINATURA.has(evento)) {
      await finalizar(null);
      return { status: 200, corpo: "evento ignorado" };
    }

    const pgto = (corpo["payment"] ?? {}) as Json;
    const ass = (corpo["subscription"] ?? {}) as Json;
    const ehPagamento = EVENTOS_PAGAMENTO.has(evento);
    const alvo = ehPagamento ? pgto : ass;

    const identificacao = {
      externalReference: texto(alvo["externalReference"]),
      assinaturaId: ehPagamento ? texto(pgto["subscription"]) : texto(ass["id"]),
      clienteId: texto(alvo["customer"]),
    };

    const local = await resolverOrganizacao(db, identificacao);

    if (!local) {
      const outroAmbiente = await ehDeOutroAmbiente(identificacao);
      const orfa = await referenciaOrfa(db, identificacao.externalReference);
      const detalhe = `ref=${identificacao.externalReference ?? "-"} assinatura=${
        identificacao.assinaturaId ?? "-"
      } cliente=${identificacao.clienteId ?? "-"}`;
      console.error("[asaas-webhook] organizacao nao localizada", { evento, orfa, ...identificacao });
      await finalizar(
        outroAmbiente
          ? `evento_de_outro_ambiente (backend em ${ambienteAtual()}) | ${detalhe}`
          : orfa
            ? `empresa_do_banco_antigo | ${detalhe}`
            : `organizacao_nao_localizada | ${detalhe}`,
      );
      return { status: 200, corpo: "ok" };
    }


    console.log("[asaas-webhook] evento identificado", {
      evento,
      org: local.organization_id,
      origem: local.origem,
    });


    const { organization_id: org, assinatura, referencia } = local;

    switch (evento) {
      case "PAYMENT_CONFIRMED":
      case "PAYMENT_RECEIVED":
        await pagamentoConfirmado(db, org, assinatura, pgto, referencia);
        break;
      case "PAYMENT_OVERDUE":
        await pagamentoVencido(db, org, assinatura, pgto);
        break;
      case "PAYMENT_DELETED":
        await pagamentoExcluido(db, org, assinatura, pgto);
        break;
      case "PAYMENT_REFUNDED":
        await pagamentoEstornado(db, org, assinatura, pgto);
        break;
      case "SUBSCRIPTION_CREATED":
      case "SUBSCRIPTION_UPDATED":
        await assinaturaSincronizar(db, org, assinatura, ass, false, evento);
        break;
      case "SUBSCRIPTION_INACTIVATED":
      case "SUBSCRIPTION_DELETED":
        await assinaturaSincronizar(db, org, assinatura, ass, true, evento);
        break;
    }

    await finalizar(null);
    return { status: 200, corpo: "ok" };
  } catch (e) {
    const motivo = e instanceof Error ? e.message.slice(0, 200) : "erro_desconhecido";
    await finalizar(motivo);
    // 200: evento já registrado com o motivo; reenvio não corrigiria o problema.
    return { status: 200, corpo: "ok" };
  }
}
