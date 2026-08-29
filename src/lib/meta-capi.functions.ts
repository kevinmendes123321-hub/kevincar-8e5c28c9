import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

const schema = z.object({
  eventName: z.enum([
    "ViewContent",
    "CompleteRegistration",
    "InitiateCheckout",
    "AddPaymentInfo",
    "RegistrationStarted",
    "RegistrationStepCompleted",
    "ViewPlans",
  ]),
  /** Gerado UMA vez no navegador e reaproveitado aqui (deduplicação). */
  eventId: z.string().trim().min(6).max(120),
  eventSourceUrl: z.string().trim().max(500).nullish(),
  fbp: z.string().trim().max(200).nullish(),
  fbc: z.string().trim().max(300).nullish(),
  email: z.string().trim().max(255).nullish(),
  telefone: z.string().trim().max(30).nullish(),
  nome: z.string().trim().max(120).nullish(),
  externalId: z.string().trim().max(80).nullish(),
  value: z.number().nonnegative().max(1_000_000).nullish(),
  plano: z.string().trim().max(40).nullish(),
  periodo: z.string().trim().max(20).nullish(),
  step: z.number().int().min(1).max(10).nullish(),
  contentName: z.string().trim().max(120).nullish(),
});

export const rastrearEventoMeta = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data }) => {
    try {
      const req = getRequest();
      const h = req.headers;
      const ip =
        h.get("cf-connecting-ip") ||
        h.get("x-real-ip") ||
        (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() ||
        null;
      const userAgent = h.get("user-agent");

      const custom: Record<string, unknown> = {};
      if (typeof data.value === "number") {
        custom["value"] = data.value;
        custom["currency"] = "BRL";
      }
      if (typeof data.step === "number") custom["step"] = data.step;
      if (data.contentName) custom["content_name"] = data.contentName;
      if (data.plano) {
        if (!data.contentName) {
          custom["content_name"] =
            `Gestor Pro ${data.plano}${data.periodo ? ` (${data.periodo})` : ""}`;
        }
        custom["content_ids"] = [`${data.plano}${data.periodo ? `_${data.periodo}` : ""}`];
        custom["content_type"] = "product";
        custom["plano"] = data.plano;
        if (data.periodo) custom["periodo"] = data.periodo;
      }

      const { enviarEventoMeta } = await import("@/lib/meta-capi.server");
      await enviarEventoMeta({
        eventName: data.eventName,
        eventId: data.eventId,
        eventSourceUrl: data.eventSourceUrl ?? null,
        actionSource: "website",
        usuario: {
          email: data.email ?? null,
          telefone: data.telefone ?? null,
          nome: data.nome ?? null,
          externalId: data.externalId ?? null,
          ip,
          userAgent,
          fbp: data.fbp ?? null,
          fbc: data.fbc ?? null,
        },
        ...(Object.keys(custom).length > 0 ? { customData: custom } : {}),
      });
    } catch (e) {
      console.error("[meta-capi] falha ao rastrear evento", e);
    }
    return { ok: true };
  });

/**
 * Expõe apenas o ID do Pixel (valor público) para o navegador.
 * O Access Token da CAPI nunca sai do servidor.
 */
export const obterPixelIdMeta = createServerFn({ method: "GET" }).handler(async () => {
  return { pixelId: (process.env["META_PIXEL_ID"] || "").trim() };
});
