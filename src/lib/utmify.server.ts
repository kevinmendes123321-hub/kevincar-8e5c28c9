/**
 * Utmify — envio de pedidos (API de credenciais).
 *
 * Um único ponto de envio usado tanto na criação da cobrança (pendente)
 * quanto na confirmação pelo webhook do Asaas (pago/recusado/estornado).
 * Falhas nunca interrompem o checkout nem o webhook.
 */

const ENDPOINT = "https://api.utmify.com.br/api-credentials/orders";

export type StatusUtmify = "waiting_payment" | "paid" | "refused" | "refunded" | "chargedback";

export type PedidoUtmify = {
  orderId: string;
  status: StatusUtmify;
  /** "pix" | "credit_card" | "boleto" */
  paymentMethod: string;
  valor: number;
  produto: { id: string; nome: string };
  cliente: {
    nome: string | null;
    email: string | null;
    telefone?: string | null;
    documento?: string | null;
    /** A Utmify recusa o pedido quando customer.ip vem nulo. */
    ip?: string | null;
  };

  utm?: Record<string, unknown> | null;
  criadoEm?: Date;
  pagoEm?: Date | null;
  /** Empresa dona do pedido (apenas para o registro interno). */
  org?: string | null;
  /** De onde partiu o envio: "checkout" | "webhook" | "reenvio". */
  origem?: string;
};

/** Guarda o resultado do envio para diagnóstico posterior (nunca lança). */
async function registrarEnvio(entrada: {
  pedido: PedidoUtmify;
  httpStatus: number | null;
  resposta: string | null;
  erro: string | null;
  payload: unknown;
}): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("utmify_envios").insert({
      organization_id: entrada.pedido.org ?? null,
      order_id: entrada.pedido.orderId,
      status: entrada.pedido.status,
      payment_method: entrada.pedido.paymentMethod,
      valor: entrada.pedido.valor,
      origem: entrada.pedido.origem ?? "checkout",
      http_status: entrada.httpStatus,
      resposta: entrada.resposta ? entrada.resposta.slice(0, 2000) : null,
      erro: entrada.erro ? entrada.erro.slice(0, 500) : null,
      payload: (entrada.payload ?? null) as any,
    });
  } catch (e) {
    console.error("[utmify] falha ao registrar envio", e);
  }
}


function dataUtc(d: Date): string {
  return d.toISOString().slice(0, 19).replace("T", " ");
}

function centavos(v: number): number {
  return Math.round(v * 100);
}

function tracking(utm: Record<string, unknown> | null | undefined) {
  const t = (utm ?? {}) as Record<string, unknown>;
  const s = (k: string) => (typeof t[k] === "string" && t[k] ? (t[k] as string) : null);
  return {
    src: s("src"),
    sck: s("sck"),
    utm_source: s("utm_source"),
    utm_medium: s("utm_medium"),
    utm_campaign: s("utm_campaign"),
    utm_content: s("utm_content"),
    utm_term: s("utm_term"),
  };
}

export async function enviarPedidoUtmify(pedido: PedidoUtmify): Promise<void> {
  const token = process.env["UTMIFY_API_TOKEN"];

  console.log("[utmify] preparando envio", {
    orderId: pedido.orderId,
    status: pedido.status,
    paymentMethod: pedido.paymentMethod,
    valor: pedido.valor,
    token_presente: Boolean(token && token.trim()),
  });

  if (!token || !token.trim()) {
    console.error(
      "[utmify] ENVIO CANCELADO: UTMIFY_API_TOKEN ausente ou vazio no ambiente do servidor.",
      { orderId: pedido.orderId },
    );
    await registrarEnvio({
      pedido,
      httpStatus: null,
      resposta: null,
      erro: "token_ausente",
      payload: null,
    });
    return;
  }


  const criadoEm = pedido.criadoEm ?? new Date();
  const total = centavos(pedido.valor);

  if (!pedido.cliente.email) {
    console.warn("[utmify] cliente sem e-mail — a Utmify pode rejeitar o pedido", {
      orderId: pedido.orderId,
    });
  }

  const body = {
    orderId: pedido.orderId,
    platform: "GestorPro",
    paymentMethod: pedido.paymentMethod,
    status: pedido.status,
    createdAt: dataUtc(criadoEm),
    approvedDate: pedido.pagoEm ? dataUtc(pedido.pagoEm) : null,
    refundedAt: null,
    customer: {
      name: pedido.cliente.nome ?? "Cliente",
      email: pedido.cliente.email ?? "",
      phone: pedido.cliente.telefone ?? null,
      document: pedido.cliente.documento ?? null,
      country: "BR",
      ip: pedido.cliente.ip || "0.0.0.0",
    },
    products: [
      {
        id: pedido.produto.id,
        name: pedido.produto.nome,
        planId: pedido.produto.id,
        planName: pedido.produto.nome,
        quantity: 1,
        priceInCents: total,
      },
    ],
    trackingParameters: tracking(pedido.utm),
    commission: {
      totalPriceInCents: total,
      gatewayFeeInCents: 0,
      userCommissionInCents: total,
      currency: "BRL",
    },
    isTest: false,
  };

  console.log("[utmify] enviando payload:", JSON.stringify(body));

  // Timeout curto: a Utmify nunca pode segurar a resposta ao usuário.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-token": token },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const texto = await res.text();
    if (res.ok) {
      console.log("[utmify] resposta OK", res.status, texto.slice(0, 500));
    } else {
      console.error("[utmify] resposta ERRO", res.status, texto.slice(0, 1000), {
        orderId: pedido.orderId,
        endpoint: ENDPOINT,
      });
    }
    await registrarEnvio({
      pedido,
      httpStatus: res.status,
      resposta: texto,
      erro: res.ok ? null : "resposta_erro",
      payload: body,
    });
  } catch (e) {
    const erro = e instanceof Error ? e.message : String(e);
    console.error("[utmify] falha de rede/timeout", { orderId: pedido.orderId, erro });
    await registrarEnvio({
      pedido,
      httpStatus: null,
      resposta: null,
      erro: `rede/timeout: ${erro}`,
      payload: body,
    });
  } finally {
    clearTimeout(timer);

  }
}


/** Busca os dados da empresa usados na atribuição da venda. */
export async function dadosUtmifyDaOrg(org: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("organizations")
    .select("responsavel, nome, email, telefone, cnpj_digitos, cpf_digitos, utm_tracking")
    .eq("id", org)
    .maybeSingle();
  const utm = (data?.utm_tracking ?? null) as Record<string, unknown> | null;
  return {
    nome: (data?.responsavel || data?.nome || null) as string | null,
    email: (data?.email ?? null) as string | null,
    telefone: (data?.telefone ?? null) as string | null,
    documento: (data?.cnpj_digitos || data?.cpf_digitos || null) as string | null,
    ip: (typeof utm?.["_ip"] === "string" ? (utm["_ip"] as string) : null),
    utm,
  };
}

/** Grava as UTMs da sessão atual na empresa (usadas na atribuição da venda). */
export async function salvarUtmDaOrg(org: string, utm: Record<string, string>): Promise<void> {
  if (!org || !utm || Object.keys(utm).length === 0) {
    console.warn("[utmify] nada para gravar em utm_tracking", { org, chaves: Object.keys(utm ?? {}) });
    return;
  }

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Mescla com o que já estava gravado para não perder UTMs anteriores.
    const { data } = await supabaseAdmin
      .from("organizations")
      .select("utm_tracking")
      .eq("id", org)
      .maybeSingle();
    const atual = (data?.utm_tracking ?? {}) as Record<string, unknown>;
    await supabaseAdmin
      .from("organizations")
      .update({ utm_tracking: { ...atual, ...utm } as any })
      .eq("id", org);
  } catch (e) {
    console.error("[utmify] falha ao salvar UTMs da empresa", e);
  }

}
