import { useEffect, useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Building2,
  Briefcase,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { lerUtmSalvas } from "@/lib/utmify";
import {
  registrarOficina,
  registrarOficinaOAuth,
  verificarEmailNoAvanco,
} from "@/lib/onboarding.functions";
import { DIAS_TESTE, SEGMENTOS } from "@/lib/onboarding.server";
import { rastrearMeta } from "@/lib/meta-eventos";
import { Turnstile, mensagemErroTurnstile } from "@/components/turnstile";
import { captchaObrigatorio, turnstileSiteKey } from "@/lib/captcha";

export const Route = createFileRoute("/criar-conta")({
  head: () => ({
    meta: [
      { title: "Criar conta | Gestor Pro" },
      {
        name: "description",
        content: `Crie sua conta e teste o Gestor Pro grátis por ${DIAS_TESTE} dias, sem cartão de crédito.`,
      },
      { property: "og:title", content: "Criar conta | Gestor Pro" },
      {
        property: "og:description",
        content: "Crie sua conta em poucos segundos e comece o teste grátis do Gestor Pro.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CriarConta,
});

const EMAIL_DUPLICADO =
  "Este e-mail já possui uma conta. Entre na sua conta ou use 'Esqueci minha senha'.";

function idSessao() {
  if (typeof window === "undefined") return "servidor-render";
  const chave = "kc_sessao_verificacao";
  let id = sessionStorage.getItem(chave);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(chave, id);
  }
  return id;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.52h3.24c1.9-1.75 2.98-4.33 2.98-7.37Z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.98-.9 6.64-2.4l-3.24-2.52c-.9.6-2.05.96-3.4.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.6A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.39 13.91A6 6 0 0 1 6.08 12c0-.66.11-1.3.31-1.91v-2.6H3.04A10 10 0 0 0 2 12c0 1.61.39 3.14 1.04 4.51l3.35-2.6Z" />
      <path fill="#EA4335" d="M12 5.96c1.47 0 2.79.51 3.83 1.5l2.88-2.88A9.64 9.64 0 0 0 12 2a10 10 0 0 0-8.96 5.49l3.35 2.6C7.18 7.72 9.39 5.96 12 5.96Z" />
    </svg>
  );
}

function CriarConta() {
  const router = useRouter();
  const criar = useServerFn(registrarOficina);
  const criarGoogle = useServerFn(registrarOficinaOAuth);
  const checarEmail = useServerFn(verificarEmailNoAvanco);

  const [etapa, setEtapa] = useState<1 | 2>(1);
  const [modoGoogle, setModoGoogle] = useState(false);
  const [verSenha, setVerSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [checandoEmail, setChecandoEmail] = useState(false);
  const [abrindoGoogle, setAbrindoGoogle] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erroEmail, setErroEmail] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const exigeCaptcha = captchaObrigatorio();

  const [form, setForm] = useState({
    email: "",
    senha: "",
    empresa: "",
    segmento: "",
    segmento_outro: "",
  });

  const set = (campo: keyof typeof form, valor: string) =>
    setForm((f) => ({ ...f, [campo]: valor }));

  useEffect(() => {
    void rastrearMeta("RegistrationStarted", { umaVezPorSessao: "registration-started" });

    if (typeof window === "undefined") return;
    const voltouGoogle = new URLSearchParams(window.location.search).get("oauth") === "1";
    if (!voltouGoogle) return;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (error || !data.session) {
        setErro("Não foi possível concluir o acesso com Google. Tente novamente.");
        return;
      }
      setModoGoogle(true);
      set("email", data.session.user.email ?? "");
      setEtapa(2);
      void rastrearMeta("RegistrationStepCompleted", { step: 1 });
    });
  }, []);

  async function avancarEmail(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setErroEmail(null);

    if (form.senha.length < 6) {
      setErro("A senha deve ter no mínimo 6 caracteres.");
      return;
    }

    setChecandoEmail(true);
    try {
      const r = await checarEmail({
        data: { email: form.email.trim(), sessao: idSessao() },
      });
      if (!r.disponivel) {
        setErroEmail(EMAIL_DUPLICADO);
        return;
      }
      void rastrearMeta("RegistrationStepCompleted", { step: 1 });
      setEtapa(2);
    } catch (err) {
      setErroEmail(err instanceof Error ? err.message : "Não foi possível validar o e-mail.");
    } finally {
      setChecandoEmail(false);
    }
  }

  async function continuarGoogle() {
    setErro(null);
    setAbrindoGoogle(true);
    try {
      const redirectTo = `${window.location.origin}/criar-conta?oauth=1`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (error) throw error;
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : "Não foi possível continuar com Google. Tente novamente.",
      );
      setAbrindoGoogle(false);
    }
  }

  async function finalizar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (form.empresa.trim().length < 2) return setErro("Informe o nome da empresa.");
    if (!form.segmento) return setErro("Selecione o segmento da empresa.");
    if (!modoGoogle && exigeCaptcha && !captchaToken) {
      return setErro("Conclua a verificação de segurança.");
    }

    setEnviando(true);
    try {
      if (modoGoogle) {
        const { data: sessao, error: erroSessao } = await supabase.auth.getSession();
        const token = sessao.session?.access_token;
        if (erroSessao || !token) throw new Error("Sua sessão do Google expirou. Tente novamente.");

        const r = await criarGoogle({
          data: {
            accessToken: token,
            empresa: form.empresa.trim(),
            segmento: form.segmento,
            segmento_outro: form.segmento_outro.trim() || null,
            utm: lerUtmSalvas() as Record<string, string>,
          },
        });

        if (!r.ja_configurado) {
          void rastrearMeta("RegistrationStepCompleted", { step: 2 });
          void rastrearMeta("CompleteRegistration", {
            email: form.email.trim(),
            nome: "",
            telefone: null,
            contentName: "Teste grátis Gestor Pro",
          });
          toast.success(`Conta criada! Teste grátis de ${DIAS_TESTE} dias liberado.`);
        }
        await router.navigate({ to: "/" });
        return;
      }

      await criar({
        data: {
          nome: null,
          email: form.email.trim(),
          senha: form.senha,
          empresa: form.empresa.trim(),
          telefone: null,
          segmento: form.segmento,
          segmento_outro: form.segmento_outro.trim() || null,
          utm: lerUtmSalvas() as Record<string, string>,
        },
      });

      void rastrearMeta("RegistrationStepCompleted", { step: 2 });
      void rastrearMeta("CompleteRegistration", {
        email: form.email.trim(),
        telefone: null,
        nome: "",
        contentName: "Teste grátis Gestor Pro",
      });

      const { error } = await supabase.auth.signInWithPassword({
        email: form.email.trim(),
        password: form.senha,
        options: captchaToken ? { captchaToken } : {},
      });
      if (error) throw new Error("Conta criada. Faça o login para entrar.");

      toast.success(`Conta criada! Teste grátis de ${DIAS_TESTE} dias liberado.`);
      await router.navigate({ to: "/" });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível criar a conta.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="dark" style={{ colorScheme: "dark" }}>
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-6 sm:py-8">
        <div className="relative w-full max-w-[420px]">
          <div className="absolute -inset-1 rounded-[24px] bg-primary/10 blur-2xl" />

          <div className="relative w-full overflow-hidden rounded-[24px] border border-primary/20 bg-card/90 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
            <div className="mb-6 flex flex-col items-center text-center">
              <Logo variante="completa-escura" className="h-12 w-auto" />
              <h1 className="mt-5 text-2xl font-bold text-foreground">
                {etapa === 1 ? "Bem-vindo ao Gestor Pro" : "Vamos configurar seu Gestor Pro"}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {etapa === 1
                  ? "Crie sua conta em poucos segundos"
                  : "Só faltam duas informações para começar"}
              </p>
            </div>

            {etapa === 1 ? (
              <>
                <div className="mb-6 grid grid-cols-2 rounded-xl bg-muted/60 p-1">
                  <button
                    type="button"
                    onClick={() => void router.navigate({ to: "/", search: { login: "1" } as never })}
                    className="h-10 rounded-lg text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Entrar
                  </button>
                  <button
                    type="button"
                    className="h-10 rounded-lg bg-background text-sm font-semibold text-foreground shadow-sm"
                    aria-current="page"
                  >
                    Criar conta
                  </button>
                </div>

                <form onSubmit={avancarEmail} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">E-mail</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="email"
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        value={form.email}
                        onChange={(e) => {
                          set("email", e.target.value);
                          if (erroEmail) setErroEmail(null);
                        }}
                        placeholder="seu@email.com"
                        className="h-12 bg-muted/40 pl-11"
                        required
                      />
                    </div>
                    {erroEmail && <p className="text-xs font-medium text-destructive">{erroEmail}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="senha">Senha (mín. 6)</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="senha"
                        type={verSenha ? "text" : "password"}
                        autoComplete="new-password"
                        minLength={6}
                        maxLength={72}
                        value={form.senha}
                        onChange={(e) => set("senha", e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        className="h-12 bg-muted/40 pl-11 pr-11"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setVerSenha((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label={verSenha ? "Ocultar senha" : "Mostrar senha"}
                      >
                        {verSenha ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>

                  {erro && <p className="text-center text-sm font-medium text-destructive">{erro}</p>}

                  <Button type="submit" className="h-12 w-full rounded-xl font-bold" disabled={checandoEmail}>
                    {checandoEmail ? <Loader2 className="h-5 w-5 animate-spin" /> : "Criar conta grátis"}
                  </Button>
                  <p className="text-center text-xs font-medium text-muted-foreground">
                    {DIAS_TESTE} dias grátis • Sem cartão
                  </p>
                </form>

                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-border" />
                  <span className="text-xs font-medium uppercase text-muted-foreground">ou</span>
                  <div className="h-px flex-1 bg-border" />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="h-12 w-full rounded-xl font-semibold"
                  onClick={() => void continuarGoogle()}
                  disabled={abrindoGoogle}
                >
                  {abrindoGoogle ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleIcon />}
                  <span className="ml-2">Continuar com Google</span>
                </Button>
              </>
            ) : (
              <form onSubmit={finalizar} className="space-y-5">
                <button
                  type="button"
                  onClick={() => {
                    if (modoGoogle) {
                      void supabase.auth.signOut().finally(() => setModoGoogle(false));
                    }
                    setEtapa(1);
                    setErro(null);
                  }}
                  className="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="h-4 w-4" /> Voltar
                </button>

                <div className="space-y-2">
                  <Label htmlFor="empresa">Nome da empresa</Label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="empresa"
                      value={form.empresa}
                      onChange={(e) => set("empresa", e.target.value)}
                      placeholder="Ex: Oficina do João"
                      className="h-12 bg-muted/40 pl-11"
                      autoFocus
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Segmento</Label>
                  <Select value={form.segmento} onValueChange={(v) => set("segmento", v)}>
                    <SelectTrigger className="h-12 bg-muted/40">
                      <SelectValue placeholder="Selecione seu segmento" />
                    </SelectTrigger>
                    <SelectContent>
                      {SEGMENTOS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {form.segmento === "outro" && (
                  <div className="space-y-2">
                    <Label htmlFor="outro">Outro segmento</Label>
                    <div className="relative">
                      <Briefcase className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="outro"
                        value={form.segmento_outro}
                        onChange={(e) => set("segmento_outro", e.target.value)}
                        placeholder="Ex: Estética automotiva"
                        className="h-12 bg-muted/40 pl-11"
                      />
                    </div>
                  </div>
                )}

                {erro && <p className="text-center text-sm font-medium text-destructive">{erro}</p>}

                {!modoGoogle && exigeCaptcha && (
                  <div className="flex justify-center py-1">
                    <Turnstile
                      siteKey={turnstileSiteKey()}
                      onSuccess={setCaptchaToken}
                      onExpire={() => setCaptchaToken(null)}
                      onError={(codigo) => setErro(mensagemErroTurnstile(codigo))}
                      theme="dark"
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  className="h-12 w-full rounded-xl font-bold"
                  disabled={enviando || (!modoGoogle && exigeCaptcha && !captchaToken)}
                >
                  {enviando ? <Loader2 className="h-5 w-5 animate-spin" /> : "Começar a usar o Gestor Pro"}
                </Button>
                <p className="text-center text-xs font-medium text-muted-foreground">
                  {DIAS_TESTE} dias grátis • Sem cartão
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
