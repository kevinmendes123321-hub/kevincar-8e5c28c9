/**
 * Disparo de eventos do Meta com deduplicação Pixel + CAPI.
 *
 * O event_id é criado UMA única vez aqui (no navegador) e usado tanto no
 * Pixel quanto na Conversions API. O backend nunca gera outro id para estes
 * eventos. Falhas de rastreamento nunca interrompem o fluxo do usuário.
 */

import { dadosNavegadorMeta, dispararPixel, novoEventId, type EventoMeta } from "@/lib/meta-pixel";
import { rastrearEventoMeta } from "@/lib/meta-capi.functions";

type EventoDuplo = Extract<
  EventoMeta,
  "CompleteRegistration" | "StartTrial" | "InitiateCheckout"
>;

export type DadosEventoMeta = {
  email?: string | null;
  telefone?: string | null;
  nome?: string | null;
  /** ID interno da organização (não sensível). */
  externalId?: string | null;
  value?: number | null;
  plano?: string | null;
  periodo?: string | null;
};

export async function rastrearMeta(
  evento: EventoDuplo,
  dados: DadosEventoMeta = {},
): Promise<void> {
  const eventId = novoEventId();
  const { fbp, fbc } = dadosNavegadorMeta();

  const parametros: Record<string, unknown> = {};
  if (typeof dados.value === "number") {
    parametros["value"] = dados.value;
    parametros["currency"] = "BRL";
  }
  if (dados.plano) {
    parametros["content_name"] = `Gestor Pro ${dados.plano}${dados.periodo ? ` (${dados.periodo})` : ""}`;
    parametros["content_ids"] = [`${dados.plano}${dados.periodo ? `_${dados.periodo}` : ""}`];
    parametros["content_type"] = "product";
  }

  dispararPixel(evento, eventId, parametros);

  try {
    await rastrearEventoMeta({
      data: {
        eventName: evento,
        eventId,
        eventSourceUrl: typeof window !== "undefined" ? window.location.href : null,
        fbp,
        fbc,
        email: dados.email ?? null,
        telefone: dados.telefone ?? null,
        nome: dados.nome ?? null,
        externalId: dados.externalId ?? null,
        value: dados.value ?? null,
        plano: dados.plano ?? null,
        periodo: dados.periodo ?? null,
      },
    });
  } catch (e) {
    console.error("[meta] falha ao enviar evento pela CAPI", e);
  }
}
