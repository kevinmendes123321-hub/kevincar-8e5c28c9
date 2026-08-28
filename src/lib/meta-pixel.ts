/**
 * Meta Pixel — configuração pública e utilidades do navegador.
 *
 * O ID do pixel é um valor público (igual a qualquer pixel de marketing).
 * O Access Token da Conversions API NUNCA aparece aqui: ele vive apenas
 * no servidor, como secret.
 */

export const META_PIXEL_ID =
  (import.meta.env["VITE_META_PIXEL_ID"] as string | undefined)?.trim() || "";

/** Rotas onde o pixel é carregado (marketing + fluxo de contratação). */
export const ROTAS_META = [
  "/inicio",
  "/criar-conta",
  "/plano",
  "/recuperar-senha",
  "/nova-senha",
  "/termos",
  "/privacidade",
];

export function rotaComPixelMeta(pathname: string): boolean {
  return ROTAS_META.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

export type EventoMeta =
  | "PageView"
  | "ViewContent"
  | "CompleteRegistration"
  | "StartTrial"
  | "InitiateCheckout";

type Fbq = (...args: unknown[]) => void;

function fbq(): Fbq | null {
  if (typeof window === "undefined") return null;
  const f = (window as unknown as { fbq?: Fbq }).fbq;
  return typeof f === "function" ? f : null;
}

/** Gera um event_id único — criado UMA vez no navegador e reusado na CAPI. */
export function novoEventId(): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  } catch {
    /* ignora */
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function lerCookie(nome: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${nome}=([^;]*)`));
  return m?.[1] ? decodeURIComponent(m[1]) : null;
}

/** Cookies de correspondência da Meta (texto puro, conforme exigido). */
export function dadosNavegadorMeta(): { fbp: string | null; fbc: string | null } {
  let fbc = lerCookie("_fbc");
  if (!fbc && typeof window !== "undefined") {
    try {
      const fbclid = new URLSearchParams(window.location.search).get("fbclid");
      if (fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
    } catch {
      /* ignora */
    }
  }
  return { fbp: lerCookie("_fbp"), fbc };
}

/** Dispara o evento no navegador com o mesmo event_id usado na CAPI. */
export function dispararPixel(
  evento: EventoMeta,
  eventId: string,
  parametros?: Record<string, unknown>,
): void {
  const f = fbq();
  if (!f) return;
  try {
    f("track", evento, parametros ?? {}, { eventID: eventId });
  } catch {
    /* rastreamento nunca quebra a aplicação */
  }
}
