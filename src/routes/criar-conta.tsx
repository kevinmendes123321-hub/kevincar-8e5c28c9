import { useEffect, useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Info,
  Loader2,
  ArrowRight,
  Mail,
  User,
  Lock,
  Building2,
  Phone,
  Briefcase,
} from "lucide-react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import {
  TELEFONE_INVALIDO,
  mascararTelefone,
  normalizarTelefoneEntrada,
  telefoneValido,
} from "@/lib/telefone";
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
import { erroSenha, SENHAS_DIFERENTES } from "@/lib/senha-forte";
import { RequisitosSenha } from "@/components/requisitos-senha";
import { registrarOficina, verificarEmailNoAvanco } from "@/lib/onboarding.functions";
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
        content: `Crie a conta da sua oficina e teste o sistema Gestor Pro grátis por ${DIAS_TESTE} dias, sem cartão de crédito.`,
      },
      { property: "og:title", content: "Criar conta | Gestor Pro" },
      {
        property: "og:description",
        content: "Cadastre sua oficina e comece o teste grátis do sistema Gestor Pro.",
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

function CriarConta() {
  const router = useRouter();
  const criar = useServerFn(registrarOficina);
  const checarEmail = useServerFn(verificarEmailNoAvanco);

  const [etapa, setEtapa] = useState(1);

  // Início do cadastro: chegou aqui vindo de "Criar conta" / "Testar grátis".
  // Uma única vez por sessão, sem duplicar em re-render ou volta de etapa.
  useEffect(() => {
    void rastrearMeta("RegistrationStarted", { umaVezPorSessao: "registration-started" });
  }, []);

  const [verSenha, setVerSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [checandoEmail, setChecandoEmail] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erroEmail, setErroEmail] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const exigeCaptcha = captchaObrigatorio();

  const [form, setForm] = useState({
    nome: "",
    email: "",
    senha: "",
    confirmar: "",
    telefone: "",
    empresa: "",
    segmento: "",
    segmento_outro: "",
  });

  const set = (campo: keyof typeof form, valor: string) =>
    setForm((f) => ({ ...f, [campo]: valor }));

  async function avancar1(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setErroEmail(null);

    const partesNome = form.nome.trim().split(/\s+/).filter((p) => p.length >= 2);
    if (partesNome.length < 2) {
      return setErro("Informe seu nome completo (nome e sobrenome).");
    }
    if (!telefoneValido(form.telefone)) return setErro(TELEFONE_INVALIDO);

    const problemaSenha = erroSenha(form.senha);
    if (problemaSenha) return setErro(problemaSenha);
    if (form.senha !== form.confirmar) return setErro(SENHAS_DIFERENTES);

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

  async function finalizar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (form.empresa.trim().length < 2) return setErro("Informe o nome da empresa.");
    if (!form.segmento) return setErro("Selecione o segmento da empresa.");
    if (exigeCaptcha && !captchaToken) return setErro("Conclua a verificação de segurança.");

    setEnviando(true);
    try {
      await criar({
        data: {
          nome: form.nome.trim(),
          email: form.email.trim(),
          senha: form.senha,
          empresa: form.empresa.trim(),
          telefone: normalizarTelefoneEntrada(form.telefone) || null,
          segmento: form.segmento,
          segmento_outro: form.segmento_outro.trim() || null,
          utm: lerUtmSalvas() as Record<string, string>,
        },
      });
      // Rastreamento Meta: só depois da conta e da organização realmente
      // criadas no banco. Nunca interrompe o cadastro.
      void rastrearMeta("RegistrationStepCompleted", { step: 2 });
      void rastrearMeta("CompleteRegistration", {
        email: form.email.trim(),
        telefone: normalizarTelefoneEntrada(form.telefone) || null,
        nome: form.nome.trim(),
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
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <div className="relative w-full max-w-[420px]">
        {/* Glow sutil */}
        <div className="absolute -inset-1 rounded-[24px] bg-primary/5 blur-xl" />

        <div className="relative w-full overflow-hidden rounded-[24px] border border-border bg-card/80 p-8 shadow-2xl backdrop-blur-xl sm:p-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => (etapa === 1 ? router.navigate({ to: "/" }) : setEtapa(1))}
              className="rounded-full bg-muted p-2 text-muted-foreground transition-all hover:bg-muted/80 hover:text-foreground"
              aria-label="Voltar"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="flex-1 text-center text-lg font-bold text-foreground">
              {etapa === 1 ? "Criar conta" : "Sua empresa"}
            </h1>
            <Logo variante="simbolo" className="h-8 w-auto brightness-110 contrast-125" />
          </div>

          <div className="mt-8">
            {etapa === 1 && (
              <form onSubmit={avancar1} className="space-y-5">
                <div className="space-y-2 text-left">
                  <Label
                    htmlFor="nome"
                    className="ml-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    Nome completo (ex: João Silva)
                  </Label>
                  <div className="group relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                      <User className="h-5 w-5" />
                    </div>
                    <Input
                      id="nome"
                      value={form.nome}
                      onChange={(e) => set("nome", e.target.value)}
                      placeholder="Digite seu nome e sobrenome"
                      className="h-12 w-full border-border bg-muted/50 pl-11 text-foreground transition-all focus:border-primary/50 focus:ring-1 focus:ring-primary/20"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2 text-left">
                  <Label
                    htmlFor="telefone"
                    className="ml-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    WhatsApp
                  </Label>
                  <div className="group relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                      <Phone className="h-5 w-5" />
                    </div>
                    <Input
                      id="telefone"
                      value={mascararTelefone(form.telefone)}
                      inputMode="tel"
                      maxLength={16}
                      onChange={(e) => set("telefone", normalizarTelefoneEntrada(e.target.value))}
                      placeholder="(00) 00000-0000"
                      className="h-12 w-full border-border bg-muted/50 pl-11 text-foreground transition-all focus:border-primary/50 focus:ring-1 focus:ring-primary/20"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2 text-left">
                  <Label
                    htmlFor="email"
                    className="ml-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    E-mail
                  </Label>
                  <div className="group relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                      <Mail className="h-5 w-5" />
                    </div>
                    <Input
                      id="email"
                      type="email"
                      value={form.email}
                      onChange={(e) => {
                        set("email", e.target.value);
                        if (erroEmail) setErroEmail(null);
                      }}
                      placeholder="exemplo@email.com"
                      className="h-12 w-full border-border bg-muted/50 pl-11 text-foreground transition-all focus:border-primary/50 focus:ring-1 focus:ring-primary/20"
                      required
                    />
                  </div>
                  {erroEmail && (
                    <p className="ml-1 text-xs font-medium text-destructive">{erroEmail}</p>
                  )}
                </div>

                <div className="space-y-2 text-left">
                  <Label
                    htmlFor="senha"
                    className="ml-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    Senha de acesso
                  </Label>
                  <div className="group relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                      <Lock className="h-5 w-5" />
                    </div>
                    <Input
                      id="senha"
                      type={verSenha ? "text" : "password"}
                      value={form.senha}
                      onChange={(e) => set("senha", e.target.value)}
                      placeholder="Mínimo 8 caracteres"
                      className="h-12 w-full border-border bg-muted/50 pl-11 pr-11 text-foreground transition-all focus:border-primary/50 focus:ring-1 focus:ring-primary/20"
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

                <div className="space-y-2 text-left">
                  <Label
                    htmlFor="confirmar"
                    className="ml-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    Confirmar senha
                  </Label>
                  <div className="group relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                      <Lock className="h-5 w-5" />
                    </div>
                    <Input
                      id="confirmar"
                      type={verSenha ? "text" : "password"}
                      value={form.confirmar}
                      onChange={(e) => set("confirmar", e.target.value)}
                      placeholder="Repita a senha"
                      className="h-12 w-full border-border bg-muted/50 pl-11 text-foreground transition-all focus:border-primary/50 focus:ring-1 focus:ring-primary/20"
                      required
                    />
                  </div>
                  <RequisitosSenha
                    senha={form.senha}
                    confirmar={form.confirmar}
                    className="ml-1 pt-1 text-left"
                  />
                </div>

                {erro && (
                  <p className="text-center text-sm font-medium text-destructive">{erro}</p>
                )}

                <div className="space-y-2">
                  <Button
                    type="submit"
                    className="h-12 w-full rounded-xl bg-gradient-to-r from-primary to-primary/80 font-bold text-white shadow-lg shadow-primary/20 transition-all hover:scale-[1.01]"
                    disabled={checandoEmail}
                  >
                    {checandoEmail ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <>
                        Começar meu teste grátis <ArrowRight className="ml-2 h-5 w-5" />
                      </>
                    )}
                  </Button>
                  <p className="text-center text-xs font-medium text-muted-foreground">
                    {DIAS_TESTE} dias grátis • Sem cartão
                  </p>
                </div>
              </form>
            )}

            {etapa === 2 && (
              <form onSubmit={finalizar} className="space-y-5">
                <div className="space-y-2 text-left">
                  <Label
                    htmlFor="empresa"
                    className="ml-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    Nome da empresa
                  </Label>
                  <div className="group relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <Input
                      id="empresa"
                      value={form.empresa}
                      onChange={(e) => set("empresa", e.target.value)}
                      placeholder="Ex: Oficina do João"
                      className="h-12 w-full border-border bg-muted/50 pl-11 text-foreground transition-all focus:border-primary/50 focus:ring-1 focus:ring-primary/20"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2 text-left">
                  <Label className="ml-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Segmento principal
                  </Label>
                  <Select value={form.segmento} onValueChange={(v) => set("segmento", v)}>
                    <SelectTrigger className="h-12 border-border bg-muted/50 text-foreground focus:ring-primary/20">
                      <SelectValue placeholder="Selecione seu segmento" />
                    </SelectTrigger>
                    <SelectContent className="border-border bg-popover text-popover-foreground">
                      {SEGMENTOS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {form.segmento === "outro" && (
                  <div className="space-y-2 text-left">
                    <Label
                      htmlFor="outro"
                      className="ml-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      Outro (especifique)
                    </Label>
                    <div className="group relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                        <Briefcase className="h-5 w-5" />
                      </div>
                      <Input
                        id="outro"
                        value={form.segmento_outro}
                        onChange={(e) => set("segmento_outro", e.target.value)}
                        placeholder="Ex: Lanternagem, Estética..."
                        className="h-12 w-full border-border bg-muted/50 pl-11 text-foreground focus:border-primary/20"
                      />
                    </div>
                  </div>
                )}

                <div className="rounded-xl bg-slate-100 p-4 ring-1 ring-slate-200 dark:bg-primary/5 dark:ring-primary/20">
                  <div className="flex gap-3">
                    <Info className="h-5 w-5 shrink-0 text-slate-700 dark:text-primary" />
                    <p className="text-xs leading-relaxed text-slate-800 dark:text-muted-foreground">
                      <span className="mb-1 block font-bold text-slate-900 dark:text-foreground">
                        Sem cartão agora:
                      </span>
                      CPF/CNPJ e endereço só serão pedidos quando você decidir assinar um plano.
                    </p>
                  </div>
                </div>

                {erro && (
                  <p className="text-center text-sm font-medium text-destructive">{erro}</p>
                )}

                {exigeCaptcha && (
                  <div className="my-4 flex justify-center">
                    <Turnstile
                      siteKey={turnstileSiteKey()}
                      onSuccess={setCaptchaToken}
                      onExpire={() => setCaptchaToken(null)}
                      onError={(codigo) => setErro(mensagemErroTurnstile(codigo))}
                      theme="dark"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Button
                    type="submit"
                    className="h-12 w-full rounded-xl bg-gradient-to-r from-success to-success/80 font-bold text-white shadow-lg shadow-success/20 transition-all hover:scale-[1.01]"
                    disabled={enviando || (exigeCaptcha && !captchaToken)}
                  >
                    {enviando ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      "Começar meu teste grátis"
                    )}
                  </Button>
                  <p className="text-center text-xs font-medium text-muted-foreground">
                    {DIAS_TESTE} dias grátis • Sem cartão
                  </p>
                </div>
              </form>
            )}
          </div>
        </div>

        <div className="mt-6 text-center">
          <p className="text-sm text-muted-foreground">
            Já tem uma conta?{" "}
            <Link
              to="/"
              search={{ login: "1" } as never}
              className="relative z-10 inline-block cursor-pointer font-bold text-primary hover:text-primary/80"
            >
              Entrar agora
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
