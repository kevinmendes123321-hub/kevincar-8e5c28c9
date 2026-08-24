import { useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";

import { UTMIFY_PIXEL_ID, capturarUtmDaUrl, rotaPublicaUtmify } from "@/lib/utmify";

/**
 * Carrega o pixel da Utmify apenas nas páginas públicas (marketing/checkout).
 * Não roda na área logada e nunca quebra a aplicação se o script falhar.
 */
export function UtmifyPixel() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const publica = rotaPublicaUtmify(pathname);

  useEffect(() => {
    if (!publica) return;
    capturarUtmDaUrl();
  }, [publica, pathname]);

  useEffect(() => {
    if (!publica) return;

    // Pixel de conversão: só carrega quando o ID estiver configurado.
    if (UTMIFY_PIXEL_ID && !document.getElementById("utmify-pixel")) {
      (window as unknown as { pixelId?: string }).pixelId = UTMIFY_PIXEL_ID;
      const pixel = document.createElement("script");
      pixel.id = "utmify-pixel";
      pixel.async = true;
      pixel.defer = true;
      pixel.src = "https://cdn.utmify.com.br/scripts/pixel/pixel.js";
      document.head.appendChild(pixel);
    }

    // Captura de UTMs (script oficial da Utmify).
    if (document.getElementById("utmify-utms")) return;
    const utms = document.createElement("script");
    utms.id = "utmify-utms";
    utms.async = true;
    utms.defer = true;
    utms.src = "https://cdn.utmify.com.br/scripts/utms/latest.js";
    utms.setAttribute("data-utmify-prevent-xcod-sck", "");
    utms.setAttribute("data-utmify-prevent-subids", "");
    document.head.appendChild(utms);
  }, [publica]);

  return null;
}
