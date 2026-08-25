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
  };
  utm?: Record<string, unknown> | null;
  criadoEm?: Date;
  pagoEm?: Date | null;
};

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
  if (!token) return;

  const criadoEm = pedido.criadoEm ?? new Date();
  const total = centavos(pedido.valor);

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
      ip: null,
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

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-token": token },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      console.error("utmify_falha", res.status, (await res.text()).slice(0, 300));
    }
  } catch (e) {
    console.error("utmify_erro", e);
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
  return {
    nome: (data?.responsavel || data?.nome || null) as string | null,
    email: (data?.email ?? null) as string | null,
    telefone: (data?.telefone ?? null) as string | null,
    documento: (data?.cnpj_digitos || data?.cpf_digitos || null) as string | null,
    utm: (data?.utm_tracking ?? null) as Record<string, unknown> | null,
  };
}

/** Grava as UTMs da sessão atual na empresa (usadas na atribuição da venda). */
export async function salvarUtmDaOrg(org: string, utm: Record<string, string>): Promise<void> {
  if (!org || !utm || Object.keys(utm).length === 0) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("organizations").update({ utm_tracking: utm }).eq("id", org);
  } catch (e) {
    console.error("utmify_utm_salvar_falhou", e);
  }
}
