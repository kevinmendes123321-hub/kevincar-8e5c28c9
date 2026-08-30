import { useEffect, useRef, useState } from "react";
import { cn, moedaParaCampo } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  Bike,
  Briefcase,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Cpu,
  Crown,
  CreditCard,
  DollarSign,
  Gift,
  HelpCircle,
  RefreshCw,
  LayoutGrid,
  Link2,
  ListChecks,
  LogIn,
  MessageCircle,
  Menu,
  Package,
  Play,
  Printer,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCog,
  Users,
  Wrench,
  X,
  Zap,
} from "lucide-react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Demonstracao } from "@/components/marketing/demonstracao";
import { MARCA, linkSuporte } from "@/lib/marca";
import {
  BENEFICIOS,
  CTA_PRIMARIO,
  CTA_SECUNDARIO,
  FAQ,
  PASSOS,
  PLANOS_VENDA,
  RECURSOS_VITRINE,
  SEGMENTOS_VITRINE,
  TESTE_DIAS,
  brlMes,
} from "@/lib/vendas";

const ICONES: Record<string, typeof Wrench> = {
  BarChart3,
  Bike,
  Briefcase,
  Camera,
  Car,
  CheckCircle2,
  ClipboardList,
  Cpu,
  DollarSign,
  LayoutGrid,
  Link2,
  ListChecks,
  MessageCircle,
  Package,
  Printer,
  ScanLine,
  Smartphone,
  Sparkles,
  UserCog,
  Users,
  Wrench,
  Zap,
};

const Icone = ({ nome, className }: { nome: string; className?: string }) => {
  const Comp = ICONES[nome] ?? Sparkles;
  return <Comp className={className} aria-hidden />;
};

const LINKS_NAV = [
  { href: "#recursos", texto: "Recursos", icone: LayoutGrid },
  { href: "#planos", texto: "Planos", icone: Crown },
  { href: "#como-funciona", texto: "Como funciona", icone: Play },
  { href: "#duvidas", texto: "Dúvidas", icone: HelpCircle },
];

function BotaoTeste({ className }: { className?: string }) {
  return (
    <Button asChild size="lg" className={className}>
      <Link to="/criar-conta">
        {CTA_PRIMARIO}
        <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
      </Link>
    </Button>
  );
}

function Header({ aoEntrar }: { aoEntrar?: () => void }) {
  const [aberto, setAberto] = useState(false);

  const entrar = aoEntrar ? (
    <Button
      variant="ghost"
      onClick={() => {
        setAberto(false);
        aoEntrar();
      }}
      className="flex w-full items-center justify-start gap-3 px-3 py-6 text-base font-medium transition-colors hover:bg-white/5 md:w-auto md:py-2 md:text-sm"
    >
      <LogIn className="h-5 w-5 text-primary md:hidden" />
      Entrar
    </Button>
  ) : (
    <Button
      variant="ghost"
      asChild
      className="flex w-full items-center justify-start gap-3 px-3 py-6 text-base font-medium transition-colors hover:bg-white/5 md:w-auto md:py-2 md:text-sm"
    >
      <a href="/" onClick={() => setAberto(false)}>
        <LogIn className="h-5 w-5 text-primary md:hidden" />
        Entrar
      </a>
    </Button>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-white/5 bg-[#020806]/95 backdrop-blur-xl">
      <div className={cn("flex h-16 items-center gap-3", LARGURA_HERO)}>
        <a href="#inicio" className="flex items-center" aria-label={`${MARCA.nome} — início`}>
          <Logo variante="completa-escura" className="h-9 w-auto" />
        </a>

        <nav aria-label="Navegação principal" className="ml-6 hidden items-center gap-1 md:flex">
          {LINKS_NAV.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
            >
              {l.texto}
            </a>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-2 md:flex">
          {entrar}
          <Button asChild className="rounded-xl font-bold shadow-lg shadow-primary/20">
            <Link to="/criar-conta">Testar grátis</Link>
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          aria-expanded={aberto}
          aria-label={aberto ? "Fechar menu" : "Abrir menu"}
          className={cn(
            "ml-auto flex h-11 w-11 items-center justify-center rounded-xl border border-primary/20 bg-[#06130D] text-white transition-all md:hidden",
            aberto && "ring-2 ring-primary/30"
          )}
        >
          {aberto ? (
            <X className="h-6 w-6" aria-hidden />
          ) : (
            <Menu className="h-6 w-6" aria-hidden />
          )}
        </button>
      </div>

      {aberto && (
        <div className="absolute inset-x-4 top-[calc(100%+0.5rem)] z-50 overflow-hidden rounded-[2rem] border border-primary/10 bg-[#020806] shadow-[0_20px_50px_rgba(34,197,94,0.15)] backdrop-blur-2xl md:hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
          
          <nav aria-label="Navegação mobile" className="relative flex flex-col p-5">
            <div className="flex flex-col gap-1">
              {LINKS_NAV.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setAberto(false)}
                  className="group flex items-center gap-3 rounded-2xl px-3 py-4 text-base font-semibold text-foreground transition-all active:bg-white/5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0A1C13] text-primary transition-transform group-active:scale-95">
                    <l.icone className="h-5 w-5" />
                  </div>
                  <span className="flex-1">{l.texto}</span>
                  <ChevronRight className="h-5 w-5 text-muted-foreground/30" />
                </a>
              ))}
            </div>

            <div className="my-4 h-px w-full bg-gradient-to-r from-transparent via-white/5 to-transparent" />

            <div className="flex flex-col gap-4">
              {entrar}
              
              <div className="flex flex-col gap-3">
                <Button 
                  asChild 
                  size="lg" 
                  className="h-14 w-full rounded-2xl bg-primary text-base font-black text-primary-foreground shadow-lg shadow-primary/20 active:scale-[0.98]"
                >
                  <Link to="/criar-conta" onClick={() => setAberto(false)}>
                    <Gift className="mr-2 h-5 w-5" />
                    Testar grátis por {TESTE_DIAS} dias
                    <ArrowRight className="ml-auto h-5 w-5" />
                  </Link>
                </Button>
                
                <div className="flex items-center justify-center gap-2 text-xs font-bold text-muted-foreground/60">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  {TESTE_DIAS} dias grátis · sem cartão de crédito
                </div>
              </div>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

const LARGURA_HERO = "mx-auto w-[calc(100%-2rem)] max-w-[1440px] lg:w-[calc(100%-4rem)]";

function Secao({
  id,
  className,
  containerClassName,
  children,
}: {
  id?: string;
  className?: string;
  containerClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={className}>
      <div className={cn("mx-auto max-w-6xl px-4 py-14 sm:py-20", containerClassName)}>
        {children}
      </div>
    </section>
  );
}

export function PaginaVendas({ aoEntrar }: { aoEntrar?: () => void }) {
  const raizRef = useRef<HTMLDivElement>(null);

  // A landing tem tema escuro fixo: mantém o fundo da rolagem escuro sem
  // alterar o tema das telas internas.
  useEffect(() => {
    const el = raizRef.current;
    if (!el) return;
    const anterior = document.body.style.backgroundColor;
    document.body.style.backgroundColor = getComputedStyle(el).backgroundColor;
    return () => {
      document.body.style.backgroundColor = anterior;
    };
  }, []);

  return (
    <div
      id="inicio"
      ref={raizRef}
      style={{ colorScheme: "dark" }}
      className="dark min-h-screen w-full overflow-x-hidden bg-background text-foreground"
    >
      <Header {...(aoEntrar ? { aoEntrar } : {})} />

      {/* HERO */}
      <Secao containerClassName={cn(LARGURA_HERO, "px-0 py-10 sm:py-14 lg:py-16")}>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.68fr)_minmax(0,1fr)] lg:items-center lg:gap-14">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1.5 text-xs font-medium text-muted-foreground">
              <Gift className="h-3.5 w-3.5 text-primary" aria-hidden />
              <span className="font-bold text-primary">{TESTE_DIAS} dias grátis</span>
              <span aria-hidden>·</span>
              sem cartão de crédito
            </span>
            <h1
              className="mt-5 font-extrabold tracking-tight"
              style={{ fontSize: "clamp(2.5rem, 3.9vw, 4.25rem)", lineHeight: 1.02 }}
            >
              Gestão simples.
              <br />
              <span className="text-primary">Negócio organizado.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground lg:text-[1.15rem]">
              O {MARCA.nome} centraliza clientes, serviços, ordens de serviço, financeiro, equipe e
              estoque em um só lugar — no computador e no celular.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <BotaoTeste className="h-14 rounded-xl px-8 text-base font-bold shadow-lg shadow-primary/20 sm:min-w-[18rem]" />
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-14 rounded-xl border-primary/40 bg-transparent px-8 text-base font-semibold text-foreground hover:bg-primary/10 sm:min-w-[10rem]"
              >
                <a href="#planos">{CTA_SECUNDARIO}</a>
              </Button>
            </div>
            <ul className="mt-9 grid grid-cols-2 gap-y-5 border-t border-primary/10 pt-6 text-xs text-muted-foreground sm:text-sm lg:grid-cols-4 lg:gap-0">
              {[
                { t: `${TESTE_DIAS} dias com todos os recursos`, icone: ShieldCheck },
                { t: "Sem cartão de crédito", icone: CreditCard },
                { t: "Funciona no celular", icone: Smartphone },
                { t: "Cancelamento quando quiser", icone: RefreshCw },
              ].map((b, i) => (
                <li
                  key={b.t}
                  className={cn(
                    "flex flex-col items-center gap-2 px-2 text-center leading-tight",
                    i > 0 && "lg:border-l lg:border-primary/10"
                  )}
                >
                  <b.icone className="h-5 w-5 text-primary" aria-hidden />
                  {b.t}
                </li>
              ))}
            </ul>
          </div>
          <Demonstracao />
        </div>
      </Secao>


      {/* BENEFÍCIOS */}
      <Secao className="bg-muted/40">
        <h2 className="text-3xl font-bold tracking-tight">O que muda no seu dia a dia</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Menos caderno, menos planilha e menos serviço esquecido no grupo do WhatsApp.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFICIOS.map((b) => (
            <Card key={b.titulo} className="h-full">
              <CardContent className="p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Icone nome={b.icone} className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mt-4 text-base font-semibold">{b.titulo}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{b.texto}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </Secao>

      {/* RECURSOS */}
      <Secao id="recursos">
        <h2 className="text-3xl font-bold tracking-tight">Tudo o que já está pronto para usar</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Todos os recursos abaixo estão incluídos no plano Gestor Pro.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {RECURSOS_VITRINE.map((r) => (
            <div key={r.nome} className="rounded-xl border border-border bg-card p-4">
              <Icone nome={r.icone} className="h-5 w-5 text-primary" />
              <h3 className="mt-3 text-sm font-semibold">{r.nome}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{r.texto}</p>
            </div>
          ))}
        </div>
      </Secao>

      {/* COMO FUNCIONA */}
      <Secao id="como-funciona" className="bg-navy text-foreground">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Como funciona</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Três passos para colocar o negócio no lugar.
        </p>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {PASSOS.map((p) => (
            <li key={p.numero} className="rounded-xl border border-border p-5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                {p.numero}
              </span>
              <h3 className="mt-4 text-base font-semibold text-foreground">{p.titulo}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{p.texto}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8">
          <BotaoTeste />
        </div>
      </Secao>

      {/* SEGMENTOS */}
      <Secao>
        <h2 className="text-3xl font-bold tracking-tight">Feito para quem trabalha com serviços</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Os nomes das telas se adaptam ao seu segmento — de veículos a itens e equipamentos.
        </p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SEGMENTOS_VITRINE.map((s) => (
            <div
              key={s.nome}
              className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-4"
            >
              <Icone nome={s.icone} className="h-5 w-5 text-primary" />
              <span className="text-sm font-medium">{s.nome}</span>
            </div>
          ))}
        </div>
      </Secao>

      {/* PLANOS */}
      <Secao id="planos" className="bg-muted/40">
        <h2 className="text-center text-3xl font-bold tracking-tight">Um plano completo para o seu negócio</h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-muted-foreground">
          Todas as ferramentas do Gestor Pro por um preço simples e sem complicação.
        </p>
        <div className="mx-auto mt-8 grid max-w-lg items-stretch gap-6">
          {PLANOS_VENDA.map((p) => {
            const Icon = Crown;

            return (
              <Card
                key={p.id}
                className={cn(
                  "relative flex h-full flex-col overflow-hidden border-border/50 bg-card/40 transition-all hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5",
                  p.destaque ? "ring-2 ring-primary shadow-lg shadow-primary/10" : ""
                )}
              >
                {p.destaque && (
                  <div className="absolute right-0 top-0 bg-primary px-3 py-1 text-[10px] font-bold text-white uppercase tracking-wider rounded-bl-lg">
                    PLANO COMPLETO
                  </div>
                )}

                <CardContent className="flex h-full flex-1 flex-col p-6">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-success/10 shadow-inner">
                    <Icon className="h-6 w-6 text-success" />
                  </div>

                  <h3 className="text-xl font-bold">{p.nome}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{p.resumo}</p>

                  <div className="mt-6 flex items-baseline gap-1">
                    <span className="text-sm font-medium text-muted-foreground">R$</span>
                    <span className="text-4xl font-black text-foreground">
                      {moedaParaCampo(p.preco)}
                    </span>
                    <span className="text-sm font-medium text-muted-foreground">/mês</span>
                  </div>

                  <div className="mt-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    1 usuário com login incluído · OS ILIMITADAS
                  </div>

                  <ul className="mt-8 flex-1 space-y-3">
                    {p.itens.map((i) => {
                      const isLegacy = i.startsWith("Tudo do ");
                      return (
                        <li key={i} className="flex items-start gap-3 text-sm">
                          <div className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success/20">
                            <Check className="h-2.5 w-2.5 text-success" aria-hidden />
                          </div>
                          <span
                            className={cn(
                              "leading-tight",
                              isLegacy ? "font-bold text-success" : "text-muted-foreground"
                            )}
                          >
                            {isLegacy ? `${i} +` : i}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  <Button
                    asChild
                    className={cn(
                      "mt-8 h-11 w-full rounded-xl font-bold shadow-lg transition-all",
                      p.destaque
                        ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-primary/20"
                        : "border-border/50 bg-background/50 hover:bg-background shadow-black/10"
                    )}
                    variant={p.destaque ? "default" : "outline"}
                  >
                    <Link to="/criar-conta">Testar grátis por 3 dias</Link>
                  </Button>
                  <p className="mt-3 text-center text-xs text-muted-foreground">3 dias grátis • Sem cartão</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
        <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
          <Icone nome="Zap" className="h-3.5 w-3.5 text-success" />
          Funcionários sem acesso ao sistema podem ser cadastrados sem ocupar vaga de usuário.
        </p>
      </Secao>

      {/* TESTE GRÁTIS */}
      <Secao>
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-6 sm:p-10">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Teste o {MARCA.nome} completo por {TESTE_DIAS} dias
          </h2>
          <ul className="mt-4 grid gap-2 text-sm text-muted-foreground sm:grid-cols-3">
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-success" aria-hidden />
              Todos os recursos liberados
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-success" aria-hidden />
              1 usuário com login incluído
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-success" aria-hidden />
              Sem cartão para começar
            </li>
          </ul>
          <div className="mt-6">
            <BotaoTeste />
          </div>
        </div>
      </Secao>

      {/* FAQ */}
      <Secao id="duvidas" className="bg-muted/40">
        <h2 className="text-3xl font-bold tracking-tight">Dúvidas frequentes</h2>
        <Accordion type="single" collapsible className="mt-6">
          {FAQ.map((f) => (
            <AccordionItem key={f.pergunta} value={f.pergunta}>
              <AccordionTrigger className="text-left text-base">{f.pergunta}</AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground">
                {f.resposta}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Secao>

      {/* CTA FINAL */}
      <Secao className="bg-navy text-foreground">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Comece a organizar seu negócio hoje.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Crie sua conta e use o {MARCA.nome} completo por {TESTE_DIAS} dias, sem cartão de
            crédito.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <BotaoTeste />
            <Button asChild size="lg" variant="outline" className="border-border bg-transparent text-foreground hover:bg-foreground/10">
              <a href="#planos">{CTA_SECUNDARIO}</a>
            </Button>
          </div>
        </div>
      </Secao>

      <FooterPublico logoEscura {...(aoEntrar ? { aoEntrar } : {})} />
    </div>
  );
}

export function FooterPublico({
  aoEntrar,
  logoEscura,
}: {
  aoEntrar?: () => void;
  logoEscura?: boolean;
}) {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <Logo variante={logoEscura ? "completa-escura" : "completa"} className="h-7 w-auto" />
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">{MARCA.descricaoCurta}</p>
          <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-success" aria-hidden />
            Dados separados por empresa e acesso protegido.
          </p>
        </div>

        <nav aria-label="Institucional">
          <h2 className="text-sm font-semibold">Gestor Pro</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <a href="/inicio#recursos" className="hover:text-foreground">
                Recursos
              </a>
            </li>
            <li>
              <a href="/inicio#planos" className="hover:text-foreground">
                Planos
              </a>
            </li>
            <li>
              <a href="/inicio#duvidas" className="hover:text-foreground">
                Dúvidas
              </a>
            </li>
          </ul>
        </nav>

        <nav aria-label="Suporte e legal">
          <h2 className="text-sm font-semibold">Ajuda</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <a
                href={linkSuporte()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-foreground"
              >
                <MessageCircle className="h-4 w-4" aria-hidden />
                Suporte no WhatsApp
              </a>
            </li>
            <li>
              <Link to="/termos" className="hover:text-foreground">
                Termos de Uso
              </Link>
            </li>
            <li>
              <Link to="/privacidade" className="hover:text-foreground">
                Política de Privacidade
              </Link>
            </li>
            <li>
              {aoEntrar ? (
                <button type="button" onClick={aoEntrar} className="hover:text-foreground">
                  Entrar
                </button>
              ) : (
                <a href="/" className="hover:text-foreground">
                  Entrar
                </a>
              )}
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-border px-4 py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {MARCA.nome}. Todos os direitos reservados.
      </div>
    </footer>
  );
}
