import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { novoEventId, rotaComPixelMeta, dispararPixel } from "@/lib/meta-pixel";
import { obterPixelIdMeta } from "@/lib/meta-capi.functions";

type FbqStub = ((...args: unknown[]) => void) & {
  queue: unknown[];
  loaded: boolean;
  version: string;
  push?: unknown;
  callMethod?: (...args: unknown[]) => void;
};

/**
 * Carrega o Meta Pixel nas páginas de marketing e no fluxo de contratação.
 * A rota "/" só recebe o pixel quando o visitante está deslogado (página de
 * vendas). Nunca roda na área logada e nunca quebra a aplicação.
 */
export function MetaPixel() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [deslogado, setDeslogado] = useState<boolean | null>(null);
  const [pixelId, setPixelId] = useState("");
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

  // O ID do pixel é público, mas fica no backend para não precisar de build
  // novo quando mudar. O Access Token nunca é exposto.
  useEffect(() => {
    let vivo = true;
    obterPixelIdMeta()
      .then((r) => {
        if (vivo) setPixelId(r.pixelId);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  const ehVendas = pathname === "/" && deslogado === true;
  const ativo = Boolean(pixelId) && (rotaComPixelMeta(pathname) || ehVendas);

  useEffect(() => {
    if (!ativo) return;
    const w = window as unknown as { fbq?: FbqStub; _fbq?: unknown };

    if (!w.fbq) {
      const n: FbqStub = Object.assign(
        (...args: unknown[]) => {
          if (n.callMethod) n.callMethod(...args);
          else n.queue.push(args);
        },
        { queue: [] as unknown[], loaded: true, version: "2.0" },
      ) as FbqStub;
      n.push = n;
      w.fbq = n;
      w._fbq = n;

      const s = document.createElement("script");
      s.id = "meta-pixel";
      s.async = true;
      s.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.appendChild(s);

      w.fbq("init", pixelId);
    }
  }, [ativo, pixelId]);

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
