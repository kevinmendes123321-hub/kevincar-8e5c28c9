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

/** Eventos padrão da Meta. */
export type EventoPadrao =
  | "PageView"
  | "ViewContent"
  | "CompleteRegistration"
  | "InitiateCheckout"
  | "AddPaymentInfo"
  | "Purchase";

/** Eventos personalizados (enviados com trackCustom). */
export type EventoCustom =
  | "RegistrationStarted"
  | "RegistrationStepCompleted"
  | "ViewPlans";

export type EventoMeta = EventoPadrao | EventoCustom;

const CUSTOMIZADOS: readonly EventoCustom[] = [
  "RegistrationStarted",
  "RegistrationStepCompleted",
  "ViewPlans",
];

export function ehEventoCustom(evento: EventoMeta): evento is EventoCustom {
  return (CUSTOMIZADOS as readonly string[]).includes(evento);
}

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

/**
 * Trava anti-duplicidade por sessão do navegador.
 * Retorna true na primeira vez que a chave aparece.
 */
export function primeiraVezNaSessao(chave: string): boolean {
  if (typeof window === "undefined") return false;
  const k = `meta:once:${chave}`;
  try {
    if (window.sessionStorage.getItem(k)) return false;
    window.sessionStorage.setItem(k, "1");
    return true;
  } catch {
    // Sem sessionStorage (modo restrito): usa memória do próprio documento.
    const w = window as unknown as { __metaOnce?: Set<string> };
    w.__metaOnce ??= new Set<string>();
    if (w.__metaOnce.has(k)) return false;
    w.__metaOnce.add(k);
    return true;
  }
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
    const metodo = ehEventoCustom(evento) ? "trackCustom" : "track";
    f(metodo, evento, parametros ?? {}, { eventID: eventId });
  } catch {
    /* rastreamento nunca quebra a aplicação */
  }
}
