/**
 * Envio de e-mails do app pelo Resend (via gateway de connectors da Lovable).
 * Server-only: nunca importar em componentes de tela.
 */

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

/** Domínio verificado no Resend usado como remetente dos e-mails do app. */
export const DOMINIO_EMAIL = "xn--gestorpr-d5a.com";
export const REMETENTE = `Gestor Pro <nao-responda@${DOMINIO_EMAIL}>`;

export type ResultadoEmail = { enviado: boolean; erro?: string };

export type EnvioEmail = {
  para: string;
  assunto: string;
  html: string;
  texto?: string;
  responderPara?: string | null;
};

const emailValido = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

/**
 * Envia um e-mail transacional. Nunca lança: e-mail é efeito colateral e não
 * pode derrubar o fluxo principal (cadastro, salvar OS, webhook de cobrança).
 */
export async function enviarEmail(envio: EnvioEmail): Promise<ResultadoEmail> {
  const para = envio.para?.trim() ?? "";
  if (!emailValido(para)) return { enviado: false, erro: "email_invalido" };

  const lovableKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!lovableKey || !resendKey) {
    console.error("[email] credenciais ausentes para envio pelo Resend");
    return { enviado: false, erro: "credenciais_ausentes" };
  }

  try {
    const resposta = await fetch(`${GATEWAY_URL}/emails`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": resendKey,
      },
      body: JSON.stringify({
        from: REMETENTE,
        to: [para],
        subject: envio.assunto,
        html: envio.html,
        ...(envio.texto ? { text: envio.texto } : {}),
        ...(envio.responderPara && emailValido(envio.responderPara)
          ? { reply_to: envio.responderPara.trim() }
          : {}),
      }),
    });

    if (!resposta.ok) {
      const corpo = await resposta.text();
      console.error(`[email] falha no envio [${resposta.status}]: ${corpo}`);
      return { enviado: false, erro: `http_${resposta.status}` };
    }

    return { enviado: true };
  } catch (e) {
    console.error("[email] erro inesperado no envio:", e);
    return { enviado: false, erro: "erro_inesperado" };
  }
}
