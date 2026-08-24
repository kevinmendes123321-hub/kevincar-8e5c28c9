/**
 * Utmify — configuração compartilhada (segura para o navegador).
 *
 * O ID do pixel é um valor público (igual a qualquer pixel de marketing).
 * Pode ser definido por variável de ambiente ou pela constante abaixo.
 */

export const UTMIFY_PIXEL_ID =
  (import.meta.env["VITE_UTMIFY_PIXEL_ID"] as string | undefined)?.trim() ||
  "6a8cd66293e799225eb04ca7";

/** Rotas públicas onde o pixel é carregado. */
export const ROTAS_PUBLICAS_UTMIFY = [
  "/inicio",
  "/criar-conta",
  "/plano",
  "/recuperar-senha",
  "/nova-senha",
  "/termos",
  "/privacidade",
  "/acompanhar",
  "/confirmar",
];

export function rotaPublicaUtmify(pathname: string): boolean {
  return ROTAS_PUBLICAS_UTMIFY.some(
    (r) => pathname === r || pathname.startsWith(`${r}/`),
  );
}

export type UtmParams = {
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_term?: string | null;
  src?: string | null;
  sck?: string | null;
};

export const CHAVES_UTM = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "src",
  "sck",
] as const;

const STORAGE_KEY = "gestorpro:utmify";

/** Lê os parâmetros da URL atual e guarda no navegador (primeiro toque vence). */
export function capturarUtmDaUrl(): void {
  if (typeof window === "undefined") return;
  try {
    const q = new URLSearchParams(window.location.search);
    const novos: UtmParams = {};
    let achou = false;
    for (const k of CHAVES_UTM) {
      const v = q.get(k);
      if (v) {
        (novos as Record<string, string>)[k] = v.slice(0, 200);
        achou = true;
      }
    }
    if (!achou) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(novos));
  } catch {
    /* localStorage indisponível */
  }
}

/** Recupera as UTMs guardadas no navegador. */
export function lerUtmSalvas(): UtmParams {
  if (typeof window === "undefined") return {};
  try {
    const cru = window.localStorage.getItem(STORAGE_KEY);
    if (!cru) return {};
    const obj = JSON.parse(cru) as Record<string, unknown>;
    const saida: UtmParams = {};
    for (const k of CHAVES_UTM) {
      const v = obj[k];
      if (typeof v === "string" && v) (saida as Record<string, string>)[k] = v;
    }
    return saida;
  } catch {
    return {};
  }
}
