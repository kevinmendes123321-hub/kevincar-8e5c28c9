import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Logo } from "@/components/logo";
import { SeletorEmpresa } from "@/components/seletor-empresa";
import { useAcesso } from "@/hooks/use-acesso";
import { supabase } from "@/integrations/supabase/client";
import { SEGMENTOS } from "@/lib/onboarding.server";
import { rotuloEquipe } from "@/lib/equipe";
import { configSegmento } from "@/lib/segmento-item";
import { RecursoBloqueadoDialog } from "@/components/recurso-gate";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  LayoutDashboard,
  Users,
  Car,
  Wrench,
  Package,
  Receipt,
  CalendarDays,
  ClipboardList,
  BarChart3,
  HardHat,
  Settings,
  Building2,
  CreditCard,
  ListChecks,
  Lock,
  HelpCircle,
  MessageCircle,
  Mail,
  Clock,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

type ItemMenu = {
  title: string;
  url: string;
  icon: typeof Users;
  feature?: string;
  onClick?: () => void;
  search?: Record<string, string>;
};

const operacao: ItemMenu[] = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Clientes", url: "/clientes", icon: Users },
  { title: "Veículos", url: "/veiculos", icon: Car },
  { title: "Ordens de serviço", url: "/ordens", icon: Wrench },
  {
    title: "Serviços em aberto",
    url: "/ordens",
    icon: ClipboardList,
    search: { status: "abertos" },
  },
  { title: "Agenda", url: "/agenda", icon: CalendarDays, feature: "agenda" },
];

const gestaoBase: ItemMenu[] = [
  { title: "Catálogo de serviços", url: "/servicos", icon: ListChecks },
  { title: "Orçamentos", url: "/orcamentos", icon: Receipt },
  { title: "Estoque", url: "/estoque", icon: Package, feature: "estoque" },
  { title: "Equipe", url: "/mecanicos", icon: HardHat, feature: "equipe" },
  { title: "Relatórios", url: "/relatorios", icon: BarChart3, feature: "financeiro_avancado" },
  { title: "Meu plano", url: "/plano", icon: CreditCard },
  { title: "Configurações", url: "/configuracoes", icon: Settings },
  {
    title: "Suporte / Ajuda",
    url: "#suporte",
    icon: HelpCircle,
    onClick: () => {},
  },
];

const WHATSAPP_LINK =
  "https://wa.me/5574991200711?text=Olá,%20preciso%20de%20ajuda%20com%20o%20Gestor%20Pro";

function abrirWhatsappExterno() {
  window.open(WHATSAPP_LINK, "_blank", "noopener,noreferrer");
}

export function AppSidebar() {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const fecharNoMobile = () => {
    if (isMobile) setOpenMobile(false);
  };
  const collapsed = state === "collapsed";
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const searchAtual = useRouterState({ select: (r) => r.location.search }) as Record<string, unknown>;

  const itemAtivo = (item: ItemMenu) => {
    if (pathname !== item.url) return false;
    if (item.url === "/ordens") {
      const emAberto = searchAtual["status"] === "abertos";
      return item.search?.["status"] === "abertos" ? emAberto : !emAberto;
    }
    return true;
  };
  const { isSuperAdmin, contexto, temRecurso } = useAcesso();
  const [bloqueado, setBloqueado] = useState<string | null>(null);
  const [suporteAberto, setSuporteAberto] = useState(false);
  const nomeOficina = contexto?.organizacao_nome ?? "Meu negócio";
  const segmento = (contexto as any)?.organizacao_segmento as string | null | undefined;
  const rotulo = SEGMENTOS.find((s) => s.value === segmento)?.label ?? segmento ?? "Gestão de serviços";
  const [emailConta, setEmailConta] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (ativo) setEmailConta(data.user?.email ?? null);
    });
    return () => {
      ativo = false;
    };
  }, []);

  const cfgItem = configSegmento(segmento);

  const gestao = gestaoBase.map((item) =>
    item.url === "/mecanicos"
      ? { ...item, title: rotuloEquipe(segmento).menu }
      : item,
  );

  const operacaoMenu = operacao.map((item) =>
    item.url === "/veiculos" ? { ...item, title: cfgItem.rotuloPlural } : item,
  );

  const abrirSuporte = () => {
    fecharNoMobile();
    setSuporteAberto(true);
  };

  const renderItems = (items: ItemMenu[]) => (
    <SidebarMenu>
      {items.map((item) => {
        const travado = Boolean(item.feature) && !temRecurso(item.feature!);
        const ehSuporte = item.url === "#suporte";

        if (ehSuporte) {
          return (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton
                tooltip={item.title}
                onClick={abrirSuporte}
                className="text-sidebar-foreground/80"
              >
                <item.icon className="h-4 w-4" />
                {!collapsed && <span>{item.title}</span>}
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        }

        return (
          <SidebarMenuItem key={item.url}>
            {travado ? (
              <SidebarMenuButton
                tooltip={`${item.title} (plano superior)`}
                onClick={() => {
                  fecharNoMobile();
                  setBloqueado(item.feature!);
                }}
                className="text-sidebar-foreground/80"
              >
                <item.icon className="h-4 w-4" />
                {!collapsed && (
                  <span className="flex flex-1 items-center justify-between gap-2">
                    <span>{item.title}</span>
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                  </span>
                )}
              </SidebarMenuButton>
            ) : (
              <SidebarMenuButton asChild isActive={itemAtivo(item)} tooltip={item.title}>
                <Link
                  to={item.url}
                  {...(item.search ? { search: item.search } : {})}
                  className="flex items-center gap-3"
                  onClick={fecharNoMobile}
                >
                  <item.icon className="h-4 w-4" />
                  {!collapsed && <span>{item.title}</span>}
                </Link>
              </SidebarMenuButton>
            )}
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );

  return (
    <>
      <Sidebar collapsible="icon">
        <SidebarHeader className="border-b border-sidebar-border px-3 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sidebar-accent shadow-sm">
              <Logo variante="simbolo" className="h-7 w-7 brightness-110 contrast-125" />
            </span>
            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-bold tracking-tight">{nomeOficina}</p>
                <p className="truncate text-xs text-sidebar-foreground/70">{rotulo}</p>
                {emailConta && (
                  <p className="truncate text-[11px] text-sidebar-foreground/50" title={emailConta}>
                    {emailConta}
                  </p>
                )}
              </div>
            )}
          </div>
          {!collapsed && <SeletorEmpresa className="mt-3" />}
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Operação</SidebarGroupLabel>
            <SidebarGroupContent>{renderItems(operacaoMenu)}</SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel>Gestão</SidebarGroupLabel>
            <SidebarGroupContent>{renderItems(gestao)}</SidebarGroupContent>
          </SidebarGroup>
          {isSuperAdmin && (
            <SidebarGroup>
              <SidebarGroupLabel>Administração</SidebarGroupLabel>
              <SidebarGroupContent>
                {renderItems([
                  { title: "Controle de Assinantes", url: "/assinantes", icon: Building2 },
                ])}
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </SidebarContent>

        <RecursoBloqueadoDialog
          feature={bloqueado}
          open={bloqueado !== null}
          onOpenChange={(v) => !v && setBloqueado(null)}
        />
      </Sidebar>

      <Dialog open={suporteAberto} onOpenChange={setSuporteAberto}>
        <DialogContent className="gap-0 p-0 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Central de Suporte</DialogTitle>
            <DialogDescription>Escolha a melhor forma de falar com a gente.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 p-6 pt-0">
            <a
              href={WHATSAPP_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-whatsapp px-4 py-3 text-sm font-semibold text-whatsapp-foreground shadow-sm transition-colors hover:bg-whatsapp/90 focus:outline-none focus:ring-2 focus:ring-whatsapp focus:ring-offset-2"
            >
              <MessageCircle className="h-5 w-5" />
              Falar no WhatsApp
            </a>

            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium text-foreground">E-mail de contato</p>
                  <a
                    href="mailto:suporte@gestorpro.com"
                    className="text-sm text-primary hover:underline"
                  >
                    suporte@gestorpro.com
                  </a>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium text-foreground">Horário de atendimento</p>
                  <p className="text-sm text-muted-foreground">
                    Segunda a Sexta, das 08h às 18h
                  </p>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="p-6 pt-0">
            <Button variant="outline" onClick={() => setSuporteAberto(false)} className="w-full sm:w-auto">
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <button
        type="button"
        onClick={abrirWhatsappExterno}
        aria-label="Suporte rápido pelo WhatsApp"
        title="Suporte rápido"
        className="fixed bottom-6 right-6 z-40 mb-[env(safe-area-inset-bottom)] mr-[env(safe-area-inset-right)] flex h-14 w-14 items-center justify-center rounded-full bg-whatsapp text-whatsapp-foreground shadow-xl ring-2 ring-white/20 transition-transform hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-whatsapp focus:ring-offset-2"
      >
        <MessageCircle className="h-7 w-7" />
      </button>
    </>
  );
}
