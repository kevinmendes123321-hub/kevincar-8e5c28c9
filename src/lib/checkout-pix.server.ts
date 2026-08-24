/**
 * Pix nativo do Gestor Pro — SERVER ONLY.
 *
 * Reaproveita a assinatura Pix já criada no Asaas (nunca cria uma nova a cada
 * clique), localiza a cobrança em aberto e busca o QR Code oficial.
 * O valor NUNCA vem do frontend: é sempre resolvido por valorDoPlano().
 */
import { AsaasError, asaasGet, asaasPost } from "@/lib/asaas.server";
import { descricaoDoPlano, valorDoPlano } from "@/lib/precos.server";
import { dadosDoPagador, type OrganizacaoCobranca } from "@/lib/assinatura-asaas.server";
import type { Plano } from "@/lib/planos";
import { PERIODO_CICLO_ASAAS, normalizarPeriodo, type Periodo } from "@/lib/periodos";

type AsaasAssinatura = {
  id: string;
  status?: string;
  billingType?: string;
  value?: number;
  deleted?: boolean;
};

type AsaasCobranca = {
  id: string;
  status?: string;
  value?: number;
  dueDate?: string;
  invoiceUrl?: string;
};

type AsaasQrCode = {
  encodedImage?: string;
  payload?: string;
  expirationDate?: string;
};

type AsaasLista<T> = { data?: T[] };

const EM_ABERTO = new Set(["PENDING", "OVERDUE", "AWAITING_RISK_ANALYSIS"]);
const PAGO = new Set(["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"]);

function hojeIso() {
  return new Date().toISOString().slice(0, 10);
}

function mesmoValor(a: number | undefined, b: number) {
  return typeof a === "number" && Math.abs(a - b) < 0.005;
}

/** Assinatura Pix reaproveitável para este plano, ou null. */
async function assinaturaReaproveitavel(
  assinaturaId: string | null,
  plano: Plano,
  periodo: Periodo,
): Promise<string | null> {
  if (!assinaturaId) return null;
  try {
    const a = await asaasGet<AsaasAssinatura>(`/subscriptions/${assinaturaId}`);
    if (!a?.id || a.deleted) return null;
    if (a.status !== "ACTIVE") return null;
    if (a.billingType !== "PIX") return null;
    if (!mesmoValor(a.value, valorDoPlano(plano, periodo))) return null;
    return a.id;
  } catch (e) {
    if (e instanceof AsaasError && e.status === 404) return null;
    throw e;
  }
}

async function criarAssinatura(entrada: {
  org: OrganizacaoCobranca;
  plano: Plano;
  periodo: Periodo;
  clienteAsaas: string;
}): Promise<string> {
  const { org, plano, periodo, clienteAsaas } = entrada;
  dadosDoPagador(org, false); // valida sem exigir endereço

  const criada = await asaasPost<AsaasAssinatura>("/subscriptions", {
    customer: clienteAsaas,
    billingType: "PIX",
    cycle: PERIODO_CICLO_ASAAS[periodo],
    value: valorDoPlano(plano, periodo),
    nextDueDate: hojeIso(),
    description: descricaoDoPlano(plano, periodo).slice(0, 500),
    externalReference: `${org.id}:${plano}`,
  });
  if (!criada?.id) {
    throw new Error("Não foi possível criar a assinatura Pix. Tente novamente.");
  }
  return criada.id;
}

/** Cobrança em aberto mais recente da assinatura (ou a última paga). */
async function cobrancaAtual(assinaturaId: string): Promise<AsaasCobranca | null> {
  const lista = await asaasGet<AsaasLista<AsaasCobranca>>(
    `/subscriptions/${assinaturaId}/payments`,
    { limit: 10 },
  );
  const itens = lista.data ?? [];
  const aberta = itens.find((c) => c?.id && EM_ABERTO.has(String(c.status)));
  if (aberta) return aberta;
  const paga = itens.find((c) => c?.id && PAGO.has(String(c.status)));
  return paga ?? itens[0] ?? null;
}

export type PagamentoPix = {
  assinaturaId: string;
  cobrancaId: string;
  status: string;
  pago: boolean;
  valor: number;
  vencimento: string | null;
  qrImagem: string | null;
  qrPayload: string | null;
  invoiceUrl: string | null;
};

/**
 * Prepara (ou recupera) o pagamento Pix da organização para o plano pedido.
 * `assinaturaSalva` vem do banco — se ainda servir, é reutilizada.
 */
export async function prepararPix(entrada: {
  org: OrganizacaoCobranca;
  plano: Plano;
  periodo?: Periodo;
  clienteAsaas: string;
  assinaturaSalva: string | null;
}): Promise<PagamentoPix> {
  const { org, plano, clienteAsaas, assinaturaSalva } = entrada;
  const periodo = normalizarPeriodo(entrada.periodo);

  let assinaturaId = await assinaturaReaproveitavel(assinaturaSalva, plano, periodo);
  const reutilizada = Boolean(assinaturaId);
  if (!assinaturaId) {
    // Se a assinatura foi salva mas mudou o valor ou tipo, criamos outra
    assinaturaId = await criarAssinatura({ org, plano, periodo, clienteAsaas });
  }

  let cobranca = await cobrancaAtual(assinaturaId);
  if (!cobranca && reutilizada) {
    // Assinatura existe mas a cobrança ainda está sendo gerada: tenta de novo,
    // sem nunca criar outra assinatura.
    await new Promise((r) => setTimeout(r, 1200));
    cobranca = await cobrancaAtual(assinaturaId);
  }
  if (!cobranca?.id) {
    throw new Error(
      "A cobrança Pix ainda está sendo gerada. Aguarde alguns instantes e toque em Atualizar status.",
    );
  }

  const status = String(cobranca.status ?? "PENDING");
  const pago = PAGO.has(status);

  let qr: AsaasQrCode = {};
  if (!pago) {
    try {
      qr = await asaasGet<AsaasQrCode>(`/payments/${cobranca.id}/pixQrCode`);
    } catch {
      qr = {};
    }
  }

  return {
    assinaturaId,
    cobrancaId: cobranca.id,
    status,
    pago,
    valor: typeof cobranca.value === "number" ? cobranca.value : valorDoPlano(plano, periodo),
    vencimento: cobranca.dueDate ?? null,
    qrImagem: qr.encodedImage ?? null,
    qrPayload: qr.payload ?? null,
    invoiceUrl: cobranca.invoiceUrl ?? null,
  };
}

/** Status atual de uma cobrança no Asaas (apenas leitura). */
export async function statusCobranca(
  cobrancaId: string,
): Promise<{ status: string; pago: boolean }> {
  const c = await asaasGet<AsaasCobranca>(`/payments/${cobrancaId}`);
  const status = String(c?.status ?? "PENDING");
  return { status, pago: PAGO.has(status) };
}
