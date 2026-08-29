import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Loader2, Mail, ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/logo";
import { supabase } from "@/integrations/supabase/client";
import { Turnstile, mensagemErroTurnstile } from "@/components/turnstile";
import { captchaObrigatorio, turnstileSiteKey } from "@/lib/captcha";

export const Route = createFileRoute("/recuperar-senha")({
  head: () => ({
    meta: [
      { title: "Recuperar senha | Gestor Pro" },
      {
        name: "description",
        content: "Receba por e-mail o link para redefinir a senha da sua conta Gestor Pro.",
      },
      { property: "og:title", content: "Recuperar senha | Gestor Pro" },
      {
        property: "og:description",
        content: "Redefina a senha de acesso ao sistema de gestão Gestor Pro.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RecuperarSenha,
});

function RecuperarSenha() {
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const exigeCaptcha = captchaObrigatorio();

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (exigeCaptcha && !captchaToken) {
      setErro("Por favor, conclua a verificação de segurança.");
      return;
    }

    setCarregando(true);
    setErro(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/nova-senha`,
      ...(captchaToken ? { captchaToken } : {}),
    });
    if (error) setErro("Não foi possível enviar o link. Tente novamente.");
    else setEnviado(true);
    setCarregando(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <div className="relative w-full max-w-[420px]">
        {/* Glow Verde sutil */}
        <div className="absolute -inset-1 rounded-[24px] bg-primary/5 blur-xl" />

        <div className="relative w-full overflow-hidden rounded-[24px] border border-primary/10 bg-card/80 p-8 shadow-2xl backdrop-blur-xl sm:p-10">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="rounded-full bg-slate-800/50 p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-all"
              aria-label="Voltar"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <h1 className="flex-1 text-center text-lg font-bold text-white">
              {enviado ? "Verifique seu e-mail" : "Recuperar senha"}
            </h1>
            <div className="w-9" />
          </div>

          <div className="mt-8 flex flex-col items-center text-center">
            <Logo variante="completa-escura" className="mb-8 h-10 w-auto" />
            
            {enviado ? (
              <div className="flex flex-col items-center gap-6">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/20">
                  <Mail className="h-8 w-8 text-primary" />
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-slate-300">
                    Enviamos um link para redefinir sua senha:
                    <br />
                    <span className="mt-2 block font-bold text-white underline decoration-primary/50 underline-offset-4">{email}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Não recebeu? Verifique sua caixa de spam ou lixo eletrônico.
                  </p>
                </div>
                <Button asChild className="h-12 w-full rounded-xl bg-slate-800 font-bold text-white hover:bg-slate-700">
                  <Link to="/">Voltar para o login</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={enviar} className="w-full space-y-6">
                <p className="text-sm text-slate-400">
                  Digite seu e-mail abaixo e enviaremos as instruções para você voltar a acessar sua conta.
                </p>
                <div className="space-y-2 text-left">
                  <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-slate-400 ml-1">
                    E-mail cadastrado
                  </Label>
                  <div className="relative group">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                      <Mail className="h-5 w-5" />
                    </div>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="exemplo@email.com"
                      className="h-12 w-full border-border bg-muted/50 pl-11 text-foreground transition-all focus:border-primary/50 focus:ring-1 focus:ring-primary/20"
                      required
                    />
                  </div>
                </div>
                
                {erro && (
                  <div className="rounded-lg bg-destructive/10 p-3 text-sm font-medium text-destructive">
                    {erro}
                  </div>
                )}

                {exigeCaptcha && (
                <div className="flex justify-center my-4">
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
                  className="h-12 w-full rounded-xl bg-gradient-to-r from-primary to-primary/80 font-bold text-white shadow-lg shadow-primary/20 transition-all hover:scale-[1.01] hover:from-primary/90 hover:to-primary/70 active:scale-[0.98]" 
                  disabled={carregando || (exigeCaptcha && !captchaToken)}
                >
                  {carregando ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      Enviar link <ArrowRight className="ml-2 h-5 w-5" />
                    </>
                  )}
                </Button>
                
                <div className="text-center">
                  <Button asChild variant="link" className="text-sm font-semibold text-slate-500 hover:text-white">
                    <Link to="/">Lembrei a senha, entrar</Link>
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
