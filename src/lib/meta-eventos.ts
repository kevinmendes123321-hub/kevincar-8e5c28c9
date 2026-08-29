/**
 * Disparo de eventos do Meta com deduplicação Pixel + CAPI.
 *
 * O event_id é criado UMA única vez aqui (no navegador) e usado tanto no
 * Pixel quanto na Conversions API. O backend nunca gera outro id para estes
 * eventos. Falhas de rastreamento nunca interrompem o fluxo do usuário.
 *
 * Nenhum dado pessoal vai nos parâmetros do evento. Nome, e-mail e telefone
 * só seguem no campo de correspondência da CAPI, com hash SHA-256.
 */

import {
  dadosNavegadorMeta,
  dispararPixel,
  novoEventId,
  primeiraVezNaSessao,
  type EventoMeta,
} from "@/lib/meta-pixel";
import { rastrearEventoMeta } from "@/lib/meta-capi.functions";

type EventoDuplo = Exclude<EventoMeta, "PageView" | "ViewContent" | "Purchase">;

export type DadosEventoMeta = {
  email?: string | null;
  telefone?: string | null;
  nome?: string | null;
  /** ID interno da organização (não sensível). */
  externalId?: string | null;
  value?: number | null;
  plano?: string | null;
  periodo?: string | null;
  /** Etapa do cadastro (1, 2 ou 3). */
  step?: number | null;
  contentName?: string | null;
  /** Dispara no máximo uma vez por sessão com esta chave. */
  umaVezPorSessao?: string | null;
};

/** ID anônimo e estável do navegador. Não contém nenhum dado pessoal. */
function idAnonimo(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const k = "meta:anon-id";
    let v = window.localStorage.getItem(k);
    if (!v) {
      v = novoEventId();
      window.localStorage.setItem(k, v);
    }
    return v;
  } catch {
    return null;
  }
}

export async function rastrearMeta(
  evento: EventoDuplo,
  dados: DadosEventoMeta = {},
): Promise<void> {
  if (dados.umaVezPorSessao && !primeiraVezNaSessao(dados.umaVezPorSessao)) return;

  const eventId = novoEventId();
  const { fbp, fbc } = dadosNavegadorMeta();
  // Identificador anônimo do navegador (não é dado pessoal) — melhora a
  // correspondência quando ainda não há e-mail nem cookie _fbp.
  const externalId = dados.externalId ?? idAnonimo();

  const parametros: Record<string, unknown> = {};
  if (typeof dados.value === "number") {
    parametros["value"] = dados.value;
    parametros["currency"] = "BRL";
  }
  if (typeof dados.step === "number") parametros["step"] = dados.step;
  if (dados.contentName) parametros["content_name"] = dados.contentName;
  if (dados.plano) {
    if (!dados.contentName) {
      parametros["content_name"] =
        `Gestor Pro ${dados.plano}${dados.periodo ? ` (${dados.periodo})` : ""}`;
    }
    parametros["content_ids"] = [`${dados.plano}${dados.periodo ? `_${dados.periodo}` : ""}`];
    parametros["content_type"] = "product";
    parametros["plano"] = dados.plano;
    if (dados.periodo) parametros["periodo"] = dados.periodo;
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
        step: dados.step ?? null,
        contentName: dados.contentName ?? null,
      },
    });
  } catch (e) {
    console.error("[meta] falha ao enviar evento pela CAPI", e);
  }
}
