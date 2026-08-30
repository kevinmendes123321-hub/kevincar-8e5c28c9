import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Eye, EyeOff, Loader2, LogIn, Mail, Lock, ShieldAlert } from "lucide-react";
import { Link, useRouterState } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Logo } from "@/components/logo";
import { MARCA, lerPreferencia, gravarPreferencia, removerPreferencia, linkSuporte } from "@/lib/marca";
import { PaginaVendas } from "@/components/marketing/pagina-vendas";
import { PwaInstallButton } from "@/components/pwa-install";
import { useAcesso } from "@/hooks/use-acesso";
import { Turnstile, mensagemErroTurnstile } from "@/components/turnstile";
import { captchaObrigatorio, turnstileSiteKey } from "@/lib/captcha";
import { interpretarErroAuth } from "@/lib/erro-auth";

/** Detecta se o app está aberto instalado (PWA/standalone) ou veio do atalho. */
function useModoAplicativo() {
  const [instalado, setInstalado] = useState(false);
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const veioDoAtalho = params.get("app") === "1";
      if (veioDoAtalho) sessionStorage.setItem("gestorpro:app", "1");
      const standalone =
        window.matchMedia?.("(display-mode: standalone)").matches ||
        window.matchMedia?.("(display-mode: fullscreen)").matches ||
        window.matchMedia?.("(display-mode: minimal-ui)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      setInstalado(
        Boolean(standalone) || veioDoAtalho || sessionStorage.getItem("gestorpro:app") === "1",
      );
    } catch {
      setInstalado(false);
    }
  }, []);
  return instalado;
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [mostrarLogin, setMostrarLogin] = useState(false);
  const modoAplicativo = useModoAplicativo();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const querLogin = useRouterState({
    select: (r) => (r.location.search as Record<string, unknown> | undefined)?.["login"] === "1",
  });


  useEffect(() => {
    let vivo = true;
    // Rede de segurança: se a sessão demorar/falhar, mostramos a tela de login
    // em vez de deixar o app preso no spinner.
    const timeout = setTimeout(() => {
      if (vivo) setReady(true);
    }, 5000);

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!vivo) return;
      setSession(next);
      setReady(true);
    });
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!vivo) return;
        setSession(data.session);
      })
      .catch(() => {})
      .finally(() => {
        if (vivo) setReady(true);
      });
    return () => {
      vivo = false;
      clearTimeout(timeout);
      sub.subscription.unsubscribe();
    };
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!session) {
    if (pathname === "/" && !mostrarLogin && !querLogin && !modoAplicativo) {
      return <PaginaVendas aoEntrar={() => setMostrarLogin(true)} />;
    }

    return <LoginScreen />;
  }

  return (
    <CompleteCadastroGate>
      <AssinaturaGate>{children}</AssinaturaGate>
    </CompleteCadastroGate>
  );
}

import { CompleteCadastroGate } from "./complete-cadastro-gate";

function AssinaturaGate({ children }: { children: ReactNode }) {
  const { contexto, isLoading, isSuperAdmin, papel } = useAcesso();
  const pathname = useRouterState({ select: (r) => r.location.pathname });

  // Erro ao carregar o contexto nunca vira bloqueio: sem contexto confiável o
  // app segue e a própria tela mostra o estado de erro.
  if (isLoading || !contexto) return <>{children}</>;
  // Super admin nunca depende de teste ou assinatura de uma oficina.
  if (isSuperAdmin) return <>{children}</>;

  // O proprietário bloqueado precisa continuar chegando em "Meu plano" e no
  // checkout — são as telas necessárias para pagar e reativar.
  const rotasLiberadas = pathname === "/plano" || pathname.startsWith("/plano/");
  if (contexto.bloqueado && !rotasLiberadas) {
    return (
      <BloqueioScreen motivo={contexto.motivo_bloqueio} podeContratar={papel === "owner"} />
    );
  }

  const emTeste = Boolean(contexto.em_teste) && contexto.dias_teste !== null && contexto.dias_teste !== undefined;

  return (
    <>
      {emTeste && (
        <div className="fixed inset-x-0 top-0 z-50 bg-primary px-3 py-1.5 text-center text-xs font-semibold text-primary-foreground">
          Teste Gestor Pro completo —{" "}
          {contexto.dias_teste! <= 0
            ? "último dia"
            : `${contexto.dias_teste} ${contexto.dias_teste === 1 ? "dia restante" : "dias restantes"}`}
        </div>
      )}
      <div className={emTeste ? "pt-7" : ""}>{children}</div>
    </>
  );
}


function BloqueioScreen({
  motivo,
  podeContratar = true,
}: {
  motivo?: string | null;
  podeContratar?: boolean;
}) {
  return (
    <div className="dark" style={{ colorScheme: "dark" }}>
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
        <div className="relative w-full max-w-sm">
          {/* Glow sutil verde atrás do card, igual à tela de login */}
          <div className="absolute -inset-1 rounded-[24px] bg-primary/10 blur-2xl" />

          <div className="relative rounded-[24px] border border-primary/20 bg-card/80 p-6 text-center shadow-2xl backdrop-blur-xl">
            <Logo variante="completa-escura" className="mx-auto h-12 w-auto" />
            <h1 className="mt-4 text-lg font-bold text-foreground">
              {motivo ?? "Seu teste terminou"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {podeContratar
                ? "Seus dados continuam guardados. Escolha um plano para voltar a usar o sistema agora mesmo."
                : "Seus dados continuam guardados. Peça ao proprietário da empresa para reativar a assinatura."}
            </p>
            <div className="mt-6 space-y-2">
              {podeContratar && (
                <Button asChild className="w-full">
                  <Link to="/plano">Ver planos e assinar</Link>
                </Button>
              )}
              <Button asChild variant="outline" className="w-full">
                <a
                  href={linkSuporte(`Quero ativar minha assinatura ${MARCA.nome}.`)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Falar com o suporte
                </a>
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => void supabase.auth.signOut()}
              >
                Sair
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LoginScreen() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [lembrar, setLembrar] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const exigeCaptcha = captchaObrigatorio();

  useEffect(() => {
    const salvo = lerPreferencia("email");
    if (salvo) setEmail(salvo);
  }, []);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    if (exigeCaptcha && !captchaToken) {
      setErro("Por favor, conclua a verificação de segurança.");
      return;
    }

    setCarregando(true);
    setErro(null);

    try {
      if (lembrar) gravarPreferencia("email", email.trim());
      else removerPreferencia("email");
      
      const { error } = await supabase.auth.signInWithPassword({ 
        email: email.trim(), 
        password: senha,
        options: captchaToken ? { captchaToken } : {}
      });
      
      if (error) {
        const { mensagem, configuracao } = interpretarErroAuth(error);
        if (configuracao) console.error("[login] falha de configuração/conexão", error);
        setErro(mensagem);
      }
    } catch (err) {
      setErro(interpretarErroAuth(err).mensagem);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="dark" style={{ colorScheme: "dark" }}>
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
        <div className="relative w-full max-w-[420px]">
          {/* Efeito de Glow Verde sutil atrás do card */}
          <div className="absolute -inset-1 rounded-[24px] bg-primary/10 blur-2xl" />

          <form
            onSubmit={entrar}
            className="relative w-full overflow-hidden rounded-[24px] border border-primary/20 bg-card/80 p-8 shadow-2xl backdrop-blur-xl sm:p-10"
          >
            {/* Logo e Título */}
            <div className="mb-8 flex flex-col items-center text-center">
              <Logo variante="completa-escura" className="h-12 w-auto" />
            <p className="mt-4 text-sm font-medium text-slate-400">
              Seu negócio mais organizado, simples e lucrativo.
            </p>
          </div>

          <div className="space-y-5">
            {/* Campo E-mail */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                E-mail
              </Label>
              <div className="relative group/input">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                  <Mail className="h-5 w-5" />
                </div>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="Digite seu e-mail"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 w-full border-border bg-muted/50 pl-11 text-foreground transition-all focus:border-primary/50 focus:ring-1 focus:ring-primary/20 dark:text-white dark:placeholder:text-white/70"
                  required
                />
              </div>
            </div>

            {/* Campo Senha */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="senha" className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Senha
                </Label>
              </div>
              <div className="relative group/input">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                  <Lock className="h-5 w-5" />
                </div>
                <Input
                  id="senha"
                  type={verSenha ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Digite sua senha"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="h-12 w-full border-border bg-muted/50 pl-11 pr-11 text-card-foreground [-webkit-text-fill-color:var(--card-foreground)] caret-card-foreground transition-all focus:border-primary/50 focus:ring-1 focus:ring-primary/20 placeholder:text-muted-foreground"
                  required
                />
                <button
                  type="button"
                  onClick={() => setVerSenha((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  aria-label={verSenha ? "Ocultar senha" : "Mostrar senha"}
                >
                  {verSenha ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {/* Checkbox e Esqueci Senha */}
            <div className="flex items-center justify-between">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-400 select-none">
                <Checkbox
                  checked={lembrar}
                  onCheckedChange={(v) => setLembrar(v === true)}
                  className="border-slate-700 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
                Lembrar de mim
              </label>
              <Link to="/recuperar-senha" title="Esqueceu sua senha?" className="text-sm font-semibold text-primary hover:text-primary/80 transition-colors">
                Esqueceu sua senha?
              </Link>
            </div>

            {erro && (
              <div className="rounded-lg bg-destructive/10 p-3 text-center text-sm font-medium text-destructive animate-in fade-in zoom-in duration-200">
                {erro}
              </div>
            )}

            {/* Verificação Turnstile */}
            {exigeCaptcha && (
            <div className="pt-2">
              <Turnstile 
                siteKey={turnstileSiteKey()} 
                onSuccess={(token) => {
                  setCaptchaToken(token);
                  setErro(null);
                }}
                onExpire={() => setCaptchaToken(null)}
                onError={(codigo) => setErro(mensagemErroTurnstile(codigo))}
                theme="dark"
              />
            </div>
            )}

            {/* Botão Entrar */}
            <Button 
              type="submit" 
              className="h-12 w-full rounded-xl bg-primary font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:scale-[1.01] hover:bg-primary/90 active:scale-[0.98]" 
              disabled={carregando || (exigeCaptcha && !captchaToken)}
            >
              {carregando ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  Entrar <ArrowRight className="ml-2 h-5 w-5" />
                </>
              )}
            </Button>

            {/* Divisor */}
            <div className="flex items-center gap-3 py-2">
              <span className="h-px flex-1 bg-border/20" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">ou</span>
              <span className="h-px flex-1 bg-border/20" />
            </div>

            {/* Rodapé do Card */}
            <div className="text-center">
              <p className="text-sm text-slate-400">Ainda não tem uma conta?</p>
              <Button asChild variant="link" className="mt-1 text-primary font-bold hover:no-underline hover:text-primary/80">
                <Link to="/criar-conta">Criar conta grátis</Link>
              </Button>
            </div>

            <div className="pt-2">
              <PwaInstallButton />
            </div>
          </div>
        </form>
      </div>
    </div>
  </div>
  );
}
