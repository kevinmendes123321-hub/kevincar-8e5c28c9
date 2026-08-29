/**
 * Meta Conversions API — envio de eventos pelo servidor.
 *
 * O Access Token é lido apenas aqui dentro, a partir do secret do backend.
 * Nunca é retornado, logado ou exposto ao navegador.
 * Falhas nunca interrompem cadastro, checkout ou webhook.
 */

const VERSAO = "v21.0";

export type EventoCapi =
  | "ViewContent"
  | "CompleteRegistration"
  | "InitiateCheckout"
  | "AddPaymentInfo"
  | "Purchase"
  | "RegistrationStarted"
  | "RegistrationStepCompleted"
  | "ViewPlans";

export type DadosUsuarioMeta = {
  email?: string | null;
  telefone?: string | null;
  nome?: string | null;
  /** ID interno (organização) — não sensível. */
  externalId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
};

export type EnvioMeta = {
  eventName: EventoCapi;
  /** Para eventos do navegador, é o MESMO event_id gerado no cliente. */
  eventId: string;
  eventSourceUrl?: string | null;
  actionSource: "website" | "system_generated";
  eventTime?: Date;
  usuario: DadosUsuarioMeta;
  customData?: Record<string, unknown>;
};

async function sha256(valor: string): Promise<string> {
  const bytes = new TextEncoder().encode(valor);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const normalizar = (v: string) => v.trim().toLowerCase();

/** Telefone em E.164 sem "+" (padrão da Meta). Assume Brasil quando sem DDI. */
function normalizarTelefone(v: string): string | null {
  const d = v.replace(/\D/g, "");
  if (!d) return null;
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return d;
}

async function userData(u: DadosUsuarioMeta): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};

  if (u.email) out["em"] = [await sha256(normalizar(u.email))];

  if (u.telefone) {
    const tel = normalizarTelefone(u.telefone);
    if (tel) out["ph"] = [await sha256(tel)];
  }

  if (u.nome) {
    const partes = normalizar(u.nome).split(/\s+/).filter(Boolean);
    if (partes[0]) out["fn"] = [await sha256(partes[0])];
    if (partes.length > 1) out["ln"] = [await sha256(partes[partes.length - 1]!)];
  }

  // Identificador interno, não sensível. CPF/CNPJ nunca é enviado à Meta.
  if (u.externalId) out["external_id"] = [await sha256(String(u.externalId))];

  if (u.ip) out["client_ip_address"] = u.ip;
  if (u.userAgent) out["client_user_agent"] = u.userAgent;
  if (u.fbp) out["fbp"] = u.fbp;
  if (u.fbc) out["fbc"] = u.fbc;

  return out;
}

/** Envia um evento para a Conversions API. Nunca lança. */
export async function enviarEventoMeta(envio: EnvioMeta): Promise<void> {
  const pixelId = process.env["META_PIXEL_ID"] || process.env["VITE_META_PIXEL_ID"] || "";
  const token = process.env["META_CAPI_ACCESS_TOKEN"] || "";
  const testCode = process.env["META_TEST_EVENT_CODE"] || "";

  if (!pixelId || !token) {
    console.warn("[meta-capi] pixel ou token ausentes — evento ignorado", {
      evento: envio.eventName,
      temPixel: Boolean(pixelId),
      temToken: Boolean(token),
    });
    return;
  }

  const evento: Record<string, unknown> = {
    event_name: envio.eventName,
    event_id: envio.eventId,
    event_time: Math.floor((envio.eventTime ?? new Date()).getTime() / 1000),
    action_source: envio.actionSource,
    user_data: await userData(envio.usuario),
  };
  if (envio.eventSourceUrl) evento["event_source_url"] = envio.eventSourceUrl;
  if (envio.customData) evento["custom_data"] = envio.customData;

  const body: Record<string, unknown> = { data: [evento] };
  if (testCode) body["test_event_code"] = testCode;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(`https://graph.facebook.com/${VERSAO}/${pixelId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // O token vai na query string, conforme a Graph API. Nunca é logado.
      body: JSON.stringify({ ...body, access_token: token }),
      signal: controller.signal,
    });
    const texto = await res.text();
    if (res.ok) {
      console.log("[meta-capi] enviado", {
        evento: envio.eventName,
        eventId: envio.eventId,
        teste: Boolean(testCode),
        resposta: texto.slice(0, 300),
      });
    } else {
      console.error("[meta-capi] resposta com erro", res.status, texto.slice(0, 600), {
        evento: envio.eventName,
        eventId: envio.eventId,
      });
    }
  } catch (e) {
    console.error("[meta-capi] falha de rede/timeout", {
      evento: envio.eventName,
      eventId: envio.eventId,
      erro: e instanceof Error ? e.message : String(e),
    });
  } finally {
    clearTimeout(timer);
  }
}

/** event_id determinístico do Purchase (mesma cobrança = mesmo id). */
export function eventIdCompra(cobrancaId: string): string {
  return `purchase_${cobrancaId}`;
}
