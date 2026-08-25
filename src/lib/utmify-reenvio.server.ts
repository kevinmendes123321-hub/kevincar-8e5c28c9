/**
 * Reenvio manual de um pedido para a Utmify — SERVER ONLY.
 *
 * Usa a cobrança real do Asaas como fonte da verdade (valor, método e data de
 * pagamento) e a empresa vinculada à assinatura para os dados do cliente.
 */
import { asaasGet } from "@/lib/asaas.server";
import { enviarPedidoUtmify, dadosUtmifyDaOrg } from "@/lib/utmify.server";

type Cobranca = {
  id?: string;
  status?: string;
  value?: number;
  billingType?: string;
  subscription?: string;
  customer?: string;
  externalReference?: string;
  confirmedDate?: string;
  paymentDate?: string;
};

const PAGO = new Set(["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"]);

export async function reenviarCobrancaUtmify(cobrancaId: string): Promise<{
  ok: boolean;
  mensagem: string;
}> {
  const cobranca = await asaasGet<Cobranca>(`/payments/${cobrancaId}`);
  if (!cobranca?.id) return { ok: false, mensagem: "Cobrança não encontrada no Asaas." };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  let org: string | null = null;
  const ref = cobranca.externalReference ?? "";
  const possivelOrg = ref.split(":")[0] ?? "";
  if (/^[0-9a-f-]{36}$/i.test(possivelOrg)) {
    // Só aceita a referência quando a empresa realmente existe neste banco
    // (cobranças antigas apontam para empresas do banco anterior).
    const { data } = await supabaseAdmin
      .from("organizations")
      .select("id")
      .eq("id", possivelOrg)
      .maybeSingle();
    if (data?.id) org = data.id;
  }


  let plano = "premium";
  let periodo = "mensal";

  if (!org && cobranca.subscription) {
    const { data } = await supabaseAdmin
      .from("subscriptions")
      .select("organization_id, plano, periodo")
      .eq("provedor_assinatura_id", cobranca.subscription)
      .maybeSingle();
    if (data) {
      org = data.organization_id;
      plano = data.plano;
      periodo = data.periodo;
    }
  }
  if (!org && cobranca.customer) {
    const { data } = await supabaseAdmin
      .from("subscriptions")
      .select("organization_id, plano, periodo")
      .eq("provedor_cliente_id", cobranca.customer)
      .maybeSingle();
    if (data) {
      org = data.organization_id;
      plano = data.plano;
      periodo = data.periodo;
    }
  }
  // Última tentativa: identificar a empresa pelo CPF/CNPJ ou e-mail do cliente
  // no Asaas (cobranças criadas antes de os ids ficarem salvos localmente).
  if (!org && cobranca.customer) {
    const cliente = await asaasGet<{ cpfCnpj?: string; email?: string }>(
      `/customers/${cobranca.customer}`,
    ).catch(() => null);
    const doc = (cliente?.cpfCnpj ?? "").replace(/\D/g, "");
    if (doc.length === 11 || doc.length === 14) {
      const { data } = await supabaseAdmin
        .from("organizations")
        .select("id")
        .eq(doc.length === 14 ? "cnpj_digitos" : "cpf_digitos", doc)
        .limit(2);
      if (data?.length === 1) org = data[0]!.id;
    }
    if (!org && cliente?.email) {
      const { data } = await supabaseAdmin
        .from("organizations")
        .select("id")
        .ilike("email", cliente.email.trim())
        .limit(2);
      if (data?.length === 1) org = data[0]!.id;
    }
  }

  if (org) {
    const { data } = await supabaseAdmin
      .from("subscriptions")
      .select("plano, periodo")
      .eq("organization_id", org)
      .maybeSingle();
    if (data) {
      plano = data.plano;
      periodo = data.periodo;
    }
  }

  if (!org) return { ok: false, mensagem: "Não foi possível identificar a empresa da cobrança." };


  const pago = PAGO.has(String(cobranca.status));
  const metodo = cobranca.billingType;
  const cliente = await dadosUtmifyDaOrg(org);
  const quando = cobranca.confirmedDate || cobranca.paymentDate;

  await enviarPedidoUtmify({
    orderId: cobranca.id,
    status: pago ? "paid" : "waiting_payment",
    paymentMethod: metodo === "PIX" ? "pix" : metodo === "BOLETO" ? "boleto" : "credit_card",
    valor: typeof cobranca.value === "number" ? cobranca.value : 0,
    produto: { id: `${plano}_${periodo}`, nome: `Gestor Pro ${plano} (${periodo})` },
    cliente,
    utm: cliente.utm,
    pagoEm: pago ? (quando ? new Date(`${quando}T12:00:00Z`) : new Date()) : null,
    org,
    origem: "reenvio",
  });

  return {
    ok: true,
    mensagem: `Pedido ${cobranca.id} reenviado como ${pago ? "pago" : "aguardando pagamento"}.`,
  };
}
