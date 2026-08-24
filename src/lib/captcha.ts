// Configuração central do Cloudflare Turnstile.
// Em desenvolvimento/preview o widget frequentemente não consegue conectar,
// então usamos a chave de teste da Cloudflare (sempre aprova) ou dispensamos
// totalmente a verificação para não bloquear o login.

export const TURNSTILE_SITE_KEY_PROD = "0x4AAAAAAEZkFzGyjySoRXnN";
export const TURNSTILE_SITE_KEY_TESTE = "1x00000000000000000000AA";

export function isAmbienteDev(): boolean {
  if (import.meta.env.DEV) return true;
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".lovableproject.com") ||
    host.startsWith("id-preview--") ||
    host.endsWith("-dev.lovable.app")
  );
}

/** Em dev/preview o captcha não é obrigatório. */
export function captchaObrigatorio(): boolean {
  return !isAmbienteDev();
}

export function turnstileSiteKey(): string {
  return isAmbienteDev() ? TURNSTILE_SITE_KEY_TESTE : TURNSTILE_SITE_KEY_PROD;
}
