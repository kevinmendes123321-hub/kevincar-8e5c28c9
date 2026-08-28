import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { META_PIXEL_ID, novoEventId, rotaComPixelMeta, dispararPixel } from "@/lib/meta-pixel";

/**
 * Carrega o Meta Pixel nas páginas de marketing e no fluxo de contratação.
 * A rota "/" só recebe o pixel quando o visitante está deslogado (página de
 * vendas). Nunca roda na área logada e nunca quebra a aplicação.
 */
export function MetaPixel() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [deslogado, setDeslogado] = useState<boolean | null>(null);
  const ultimoPageView = useRef<string | null>(null);

  useEffect(() => {
    let vivo = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (vivo) setDeslogado(!data.session);
      })
      .catch(() => {
        if (vivo) setDeslogado(false);
      });
    return () => {
      vivo = false;
    };
  }, []);

  const ehVendas = pathname === "/" && deslogado === true;
  const ativo = Boolean(META_PIXEL_ID) && (rotaComPixelMeta(pathname) || ehVendas);

  useEffect(() => {
    if (!ativo) return;
    const w = window as unknown as {
      fbq?: ((...args: unknown[]) => void) & {
        queue?: unknown[];
        push?: unknown;
        loaded?: boolean;
        version?: string;
        callMethod?: (...args: unknown[]) => void;
      };
      _fbq?: unknown;
    };

    if (!w.fbq) {
      const n = function (...args: unknown[]) {
        if (n.callMethod) n.callMethod(...args);
        else n.queue?.push(args);
      } as NonNullable<typeof w.fbq>;
      n.push = n;
      n.loaded = true;
      n.version = "2.0";
      n.queue = [];
      w.fbq = n;
      w._fbq = n;

      const s = document.createElement("script");
      s.id = "meta-pixel";
      s.async = true;
      s.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.appendChild(s);

      w.fbq("init", META_PIXEL_ID);
    }
  }, [ativo]);

  // PageView a cada página pública visitada.
  useEffect(() => {
    if (!ativo) return;
    if (ultimoPageView.current === pathname) return;
    ultimoPageView.current = pathname;
    dispararPixel("PageView", novoEventId());
  }, [ativo, pathname]);

  // ViewContent na oferta principal (página de vendas e planos).
  useEffect(() => {
    if (!ativo) return;
    const oferta = pathname === "/inicio" || pathname === "/plano" || ehVendas;
    if (!oferta) return;
    dispararPixel("ViewContent", novoEventId(), {
      content_name: "Gestor Pro — planos",
      content_type: "product",
    });
  }, [ativo, ehVendas, pathname]);

  return null;
}
