import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { Logo } from "@/components/logo";
import { MARCA } from "@/lib/marca";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { AuthGate } from "@/components/auth-gate";
import { UtmifyPixel } from "@/components/utmify-pixel";
import { MetaPixel } from "@/components/meta-pixel";

import { PwaInstallButton, SairButton } from "@/components/pwa-install";
import { Button } from "@/components/ui/button";
import { recoverAndReload } from "@/lib/pwa-recovery";
import { TEMA_INLINE_SCRIPT } from "@/lib/tema";
import { TemaToggle } from "@/components/tema-toggle";
import { AdminCadastroNotificacoes } from "@/components/admin-cadastro-notificacoes";
import { AdminAssinanteDeepLink } from "@/components/admin-assinante-deep-link";

import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold text-foreground">Não foi possível carregar</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Vamos limpar a versão antiga salva no aparelho e tentar novamente.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              router.invalidate();
              reset();
              void recoverAndReload();
            }}
          >
            Tentar novamente
          </Button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Voltar ao início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Gestor Pro" },
      { name: "theme-color", content: "#16A34A" },
      {
        name: "google-site-verification",
        content: "ZSGpDh9IXNtjwl6uJ7kpoa1W6m5AIDiLPty8nm6ZUBw",
      },

      { title: "Gestor Pro | Gestão de serviços" },
      {
        name: "description",
        content:
          "Gestor Pro: clientes, itens atendidos, ordens de serviço e financeiro em um só lugar.",
      },
      { name: "author", content: MARCA.nome },
      { property: "og:title", content: "Gestor Pro | Gestão de serviços" },
      {
        property: "og:description",
        content: "Controle completo da oficina em um painel moderno e simples de usar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", href: "/gestor-pro-icon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/gestor-pro-icon.svg" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],

  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: TEMA_INLINE_SCRIPT }} />
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const publico =
    pathname.startsWith("/acompanhar") ||
    pathname.startsWith("/confirmar") ||
    pathname.startsWith("/inicio") ||
    pathname.startsWith("/termos") ||
    pathname.startsWith("/privacidade") ||
    pathname.startsWith("/criar-conta") ||
    pathname.startsWith("/recuperar-senha") ||
    pathname.startsWith("/nova-senha");


  if (publico) {
    return (
      <QueryClientProvider client={queryClient}>
        <Outlet />
        <UtmifyPixel />
        <MetaPixel />
        <Toaster />
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthGate>
        <SidebarProvider>
          <div className="flex min-h-screen w-full bg-background">
            <AppSidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b border-[var(--header-border)] bg-[#07180F] px-4 text-white">
                <SidebarTrigger aria-label="Abrir ou fechar o menu lateral" />
                <Link to="/" className="flex items-center hover:opacity-80" aria-label={MARCA.nome}>
                  <Logo variante="completa-escura" className="h-8 w-auto" />
                </Link>
                <div className="ml-auto flex items-center gap-2">
                  <AdminCadastroNotificacoes />
                  <TemaToggle className="text-white hover:bg-white/10 hover:text-white" />
                  <PwaInstallButton className="text-white border-white/20 hover:bg-white/10 hover:text-white" />
                  <SairButton className="text-white hover:bg-white/10 hover:text-white" />
                </div>
              </header>
              <main className="flex-1 p-4 sm:p-6">
                {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
                <Outlet />
              </main>
            </div>
          </div>
          <AdminAssinanteDeepLink />
        </SidebarProvider>
      </AuthGate>
      <UtmifyPixel />
      <MetaPixel />
      <Toaster />
    </QueryClientProvider>
  );
}
