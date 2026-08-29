import React, { useEffect, useRef } from 'react';

interface TurnstileProps {
  siteKey: string;
  onSuccess: (token: string) => void;
  onExpire?: () => void;
  /** Recebe o código de erro da Cloudflare (ex.: "110200" = domínio não autorizado). */
  onError?: (codigo?: string) => void;
  theme?: 'light' | 'dark' | 'auto';
}

declare global {
  interface Window {
    onloadTurnstileCallback: () => void;
    turnstile: {
      render: (
        element: string | HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          'expired-callback'?: (() => void) | undefined;
          'error-callback'?: ((codigo?: string) => void) | undefined;
          'timeout-callback'?: (() => void) | undefined;
          retry?: 'auto' | 'never';
          'retry-interval'?: number;
          theme?: 'light' | 'dark' | 'auto';
        }
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const SCRIPT_ID = 'cloudflare-turnstile-script';
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** Garante que o script da Cloudflare esteja carregado (sem depender de onload de script já existente). */
function carregarScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.turnstile) return Promise.resolve();

  const existente = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
  if (!existente) {
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  // Aguarda o objeto global aparecer, independentemente de quem inseriu o script.
  return new Promise((resolve, reject) => {
    const inicio = Date.now();
    const timer = window.setInterval(() => {
      if (window.turnstile) {
        window.clearInterval(timer);
        resolve();
      } else if (Date.now() - inicio > 15000) {
        window.clearInterval(timer);
        reject(new Error('script-timeout'));
      }
    }, 100);
  });
}

export const Turnstile: React.FC<TurnstileProps> = ({
  siteKey,
  onSuccess,
  onExpire,
  onError,
  theme = 'auto',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  // Callbacks em ref para não re-renderizar o widget a cada render do pai.
  const cbRef = useRef({ onSuccess, onExpire, onError });
  cbRef.current = { onSuccess, onExpire, onError };

  useEffect(() => {
    let cancelado = false;

    carregarScript()
      .then(() => {
        if (cancelado || !containerRef.current || widgetIdRef.current) return;
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          callback: (token) => cbRef.current.onSuccess(token),
          'expired-callback': () => cbRef.current.onExpire?.(),
          'error-callback': (codigo) => cbRef.current.onError?.(codigo),
          'timeout-callback': () => cbRef.current.onError?.('timeout'),
          retry: 'auto',
          'retry-interval': 4000,
          theme,
        });
      })
      .catch(() => {
        if (!cancelado) cbRef.current.onError?.('script-timeout');
      });

    return () => {
      cancelado = true;
      const id = widgetIdRef.current;
      widgetIdRef.current = null;
      if (id && typeof window !== 'undefined' && window.turnstile) {
        try {
          window.turnstile.remove(id);
        } catch {
          /* widget já removido */
        }
      }
    };
  }, [siteKey, theme]);

  return <div ref={containerRef} className="flex justify-center my-4 min-h-[65px]" />;
};

/** Mensagem amigável para os códigos de erro mais comuns do Turnstile. */
export function mensagemErroTurnstile(codigo?: string): string {
  if (codigo?.startsWith('110200')) {
    return 'Verificação de segurança indisponível neste domínio. O domínio precisa ser autorizado no painel do Cloudflare Turnstile.';
  }
  if (codigo === 'script-timeout') {
    return 'Não foi possível carregar a verificação de segurança. Verifique sua conexão ou bloqueadores de anúncio.';
  }
  if (codigo === 'timeout' || codigo?.startsWith('300') || codigo?.startsWith('600')) {
    return 'A verificação de segurança falhou. Tentando novamente...';
  }
  return `Erro na verificação de segurança${codigo ? ` (código ${codigo})` : ''}.`;
}
