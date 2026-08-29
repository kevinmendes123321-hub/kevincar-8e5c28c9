import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Eye, EyeOff, Info, Loader2, ArrowRight, Mail, User, Lock, Building2, Phone, Briefcase, MapPin, Hash } from "lucide-react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { CNPJ_INVALIDO, somenteDigitos } from "@/lib/cnpj";
import { CPF_INVALIDO, cpfValido, mascararCnpj, mascararCpf } from "@/lib/cpf";
import {
  TELEFONE_INVALIDO,
  mascararTelefone,
  normalizarTelefoneEntrada,
  telefoneValido,
} from "@/lib/telefone";
import { digitos, formatarCep, UFS } from "@/lib/cobranca";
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
import {
  registrarOficina,
  verificarDocumento,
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
        content: `Crie a conta da sua oficina e teste o sistema Gestor Pro grátis por ${DIAS_TESTE} dias.`,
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
const CNPJ_DUPLICADO_MSG = "Este CNPJ já está cadastrado.";
const CPF_DUPLICADO_MSG = "Este CPF já está cadastrado.";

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

type DocTipo = "cpf" | "cnpj" | "nenhum";

function CriarConta() {
  const router = useRouter();
  const criar = useServerFn(registrarOficina);
  const checarDoc = useServerFn(verificarDocumento);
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
  const [erroDoc, setErroDoc] = useState<string | null>(null);
  const [checandoDoc, setChecandoDoc] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const exigeCaptcha = captchaObrigatorio();

  const [docTipo, setDocTipo] = useState<DocTipo>("cpf");
  const [form, setForm] = useState({
    nome: "",
    email: "",
    senha: "",
    confirmar: "",
    empresa: "",
    cnpj: "",
    cpf: "",
    telefone: "",
    segmento: "",
    segmento_outro: "",
    cep: "",
    endereco: "",
    endereco_numero: "",
    endereco_complemento: "",
    bairro: "",
    cidade: "",
    uf: "",
  });

  const [buscandoCep, setBuscandoCep] = useState(false);
  const numeroInputRef = useRef<HTMLInputElement>(null);

  const set = (campo: keyof typeof form, valor: string) =>
    setForm((f) => ({ ...f, [campo]: valor }));

  const ultimoDocChecado = useRef<string>("");

  // Verificação do documento: só quando completo e localmente válido, com debounce.
  useEffect(() => {
    if (docTipo === "nenhum") {
      setErroDoc(null);
      return;
    }
    const valor = docTipo === "cpf" ? form.cpf : form.cnpj;
    const digitos = somenteDigitos(valor);

    if (!digitos) {
      setErroDoc(null);
      return;
    }
    if (docTipo === "cnpj" && digitos.length !== 14) {
      setErroDoc(digitos.length > 0 ? CNPJ_INVALIDO : null);
      return;
    }
    if (docTipo === "cpf") {
      if (digitos.length < 11) {
        setErroDoc(null);
        return;
      }
      if (!cpfValido(digitos)) {
        setErroDoc(CPF_INVALIDO);
        return;
      }
    }

    const chave = `${docTipo}:${digitos}`;
    if (ultimoDocChecado.current === chave) return;

    let cancelado = false;
    const t = setTimeout(async () => {
      setChecandoDoc(true);
      setErroDoc(null);
      try {
        const r = await checarDoc({
          data: { campo: docTipo, valor: digitos, sessao: idSessao() },
        });
        if (cancelado) return;
        ultimoDocChecado.current = chave;
        setErroDoc(
          r.disponivel ? null : docTipo === "cpf" ? CPF_DUPLICADO_MSG : CNPJ_DUPLICADO_MSG,
        );
      } catch (e) {
        if (!cancelado) setErroDoc(e instanceof Error ? e.message : null);
      } finally {
        if (!cancelado) setChecandoDoc(false);
      }
    }, 600);

    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [docTipo, form.cpf, form.cnpj, checarDoc]);

  async function buscarCep(cepValor: string) {
    const v = digitos(cepValor);
    if (v.length !== 8) return;
    
    setBuscandoCep(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${v}/json/`);
      const data = await response.json();
      
      if (data.erro) {
        toast.error("CEP não encontrado.");
        return;
      }
      
      setForm(prev => ({
        ...prev,
        endereco: data.logradouro || "",
        bairro: data.bairro || "",
        cidade: data.localidade || "",
        uf: data.uf || "",
      }));
      
      // Focar no número após preencher o endereço
      setTimeout(() => {
        numeroInputRef.current?.focus();
      }, 100);
      
    } catch (err) {
      console.error("Erro ao buscar CEP:", err);
    } finally {
      setBuscandoCep(false);
    }
  }

  async function avancar1(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setErroEmail(null);
    const problemaSenha = erroSenha(form.senha);
    if (problemaSenha) return setErro(problemaSenha);
    if (form.senha !== form.confirmar) return setErro(SENHAS_DIFERENTES);

    const partesNome = form.nome.trim().split(/\s+/).filter(p => p.length >= 2);
    if (partesNome.length < 2) {
      return setErro("Informe seu nome completo (nome e sobrenome).");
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

  function avancar2(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (form.empresa.trim().length < 2) return setErro("Informe o nome da empresa.");
    
    const valorDoc = docTipo === "cpf" ? form.cpf : form.cnpj;
    const digitosDoc = somenteDigitos(valorDoc);
    
    if (!digitosDoc) {
      return setErro("Informe um CPF ou CNPJ válido para continuar.");
    }
    
    if (docTipo === "cnpj" && digitosDoc.length !== 14) {
      return setErroDoc(CNPJ_INVALIDO);
    }
    
    if (docTipo === "cpf" && !cpfValido(digitosDoc)) {
      return setErroDoc(CPF_INVALIDO);
    }

    if (erroDoc || checandoDoc) return;
    if (form.telefone && !telefoneValido(form.telefone)) return setErro(TELEFONE_INVALIDO);
    
    // Novas validações de endereço
    if (digitos(form.cep).length !== 8) return setErro("Informe um CEP válido.");
    if (form.endereco.trim().length < 3) return setErro("Informe o endereço.");
    if (!form.endereco_numero.trim()) return setErro("Informe o número.");
    if (form.bairro.trim().length < 2) return setErro("Informe o bairro.");
    if (form.cidade.trim().length < 2) return setErro("Informe a cidade.");
    if (!form.uf) return setErro("Selecione a UF.");

    void rastrearMeta("RegistrationStepCompleted", { step: 2 });
    setEtapa(3);
  }

  async function finalizar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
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
          documento_tipo: docTipo as "cpf" | "cnpj",
          cnpj: docTipo === "cnpj" ? somenteDigitos(form.cnpj) || null : null,
          cpf: docTipo === "cpf" ? somenteDigitos(form.cpf) || null : null,
          telefone: normalizarTelefoneEntrada(form.telefone) || null,
          segmento: form.segmento,
          segmento_outro: form.segmento_outro.trim() || null,
          cep: digitos(form.cep),
          endereco: form.endereco.trim(),
          endereco_numero: form.endereco_numero.trim(),
          endereco_complemento: form.endereco_complemento.trim() || null,
          bairro: form.bairro.trim(),
          cidade: form.cidade.trim(),
          uf: form.uf,
          utm: lerUtmSalvas() as Record<string, string>,
        },
      });
      // Rastreamento Meta: só depois da conta e da organização realmente
      // criadas no banco. Nunca interrompe o cadastro.
      void rastrearMeta("RegistrationStepCompleted", { step: 3 });
      void rastrearMeta("CompleteRegistration", {
        email: form.email.trim(),
        telefone: normalizarTelefoneEntrada(form.telefone) || null,
        nome: form.nome.trim(),
        contentName: "Teste grátis Gestor Pro",
      });

      const { error } = await supabase.auth.signInWithPassword({
        email: form.email.trim(),
        password: form.senha,
        options: captchaToken ? { captchaToken } : {}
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
        {/* Glow Verde sutil */}
        <div className="absolute -inset-1 rounded-[24px] bg-primary/5 blur-xl" />

        <div className="relative w-full overflow-hidden rounded-[24px] border border-border bg-card/80 p-8 shadow-2xl backdrop-blur-xl sm:p-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => (etapa === 1 ? router.navigate({ to: "/" }) : setEtapa(etapa - 1))}
              className="rounded-full bg-muted p-2 text-muted-foreground hover:bg-muted/80 hover:text-foreground transition-all"
              aria-label="Voltar"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="flex-1 text-center text-lg font-bold text-foreground">
              {etapa === 1 ? "Criar conta" : etapa === 2 ? "Empresa e Endereço" : "Segmento"}
            </h1>
            <Logo variante="simbolo" className="h-8 w-auto brightness-110 contrast-125" />
          </div>

          <div className="mt-8">
            {etapa === 1 && (
              <form onSubmit={avancar1} className="space-y-5">
                <div className="space-y-2 text-left">
                  <Label htmlFor="nome" className="text-xs font-semibold uppercase tracking-wider text-slate-400 ml-1">
                    Nome completo (ex: João Silva)
                  </Label>
                  <div className="relative group">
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
                  <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">
                    E-mail profissional
                  </Label>
                  <div className="relative group">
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
                  {erroEmail && <p className="text-xs font-medium text-destructive ml-1">{erroEmail}</p>}
                </div>

                <div className="space-y-2 text-left">
                  <Label htmlFor="senha" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">
                    Senha de acesso
                  </Label>
                  <div className="relative group">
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
                    >
                      {verSenha ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2 text-left">
                  <Label htmlFor="confirmar" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">
                    Confirmar senha
                  </Label>
                  <div className="relative group">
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
                  <RequisitosSenha senha={form.senha} confirmar={form.confirmar} className="ml-1 pt-1 text-left" />
                </div>

                {erro && <p className="text-sm font-medium text-destructive text-center">{erro}</p>}

                <Button 
                  type="submit" 
                  className="h-12 w-full rounded-xl bg-gradient-to-r from-primary to-primary/80 font-bold text-white shadow-lg shadow-primary/20 transition-all hover:scale-[1.01]" 
                  disabled={checandoEmail}
                >
                  {checandoEmail ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Continuar <ArrowRight className="ml-2 h-5 w-5" /></>}
                </Button>
              </form>
            )}

            {etapa === 2 && (
              <form onSubmit={avancar2} className="space-y-5">
                <div className="space-y-2 text-left">
                  <Label htmlFor="empresa" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">
                    Nome da Empresa
                  </Label>
                  <div className="relative group">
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
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Documento obrigatório</Label>
                  <Select
                    value={docTipo}
                    onValueChange={(v) => {
                      setDocTipo(v as DocTipo);
                      setErroDoc(null);
                      ultimoDocChecado.current = "";
                    }}
                  >
                    <SelectTrigger className="h-12 border-border bg-muted/50 text-foreground focus:ring-primary/20">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border text-popover-foreground">
                      <SelectItem value="cpf">CPF</SelectItem>
                      <SelectItem value="cnpj">CNPJ</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {docTipo === "cnpj" && (
                  <div className="space-y-2 text-left">
                    <Label htmlFor="cnpj" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">CNPJ</Label>
                    <Input
                      id="cnpj"
                      inputMode="numeric"
                      value={mascararCnpj(form.cnpj)}
                      onChange={(e) => set("cnpj", somenteDigitos(e.target.value).slice(0, 14))}
                      placeholder="00.000.000/0000-00"
                      className="h-12 border-border bg-muted/50 text-foreground focus:border-primary/50 focus:ring-primary/20"

                    />
                    {checandoDoc && <p className="text-[10px] text-primary/70 ml-1">Verificando…</p>}
                    {erroDoc && <p className="text-[10px] font-medium text-destructive ml-1">{erroDoc}</p>}
                  </div>
                )}

                {docTipo === "cpf" && (
                  <div className="space-y-2 text-left">
                    <Label htmlFor="cpf" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">CPF</Label>
                    <Input
                      id="cpf"
                      inputMode="numeric"
                      value={mascararCpf(form.cpf)}
                      onChange={(e) => set("cpf", somenteDigitos(e.target.value).slice(0, 11))}
                      placeholder="000.000.000-00"
                      className="h-12 border-border bg-muted/50 text-foreground focus:border-primary/50 focus:ring-primary/20"
                    />
                    {checandoDoc && <p className="text-[10px] text-primary/70 ml-1">Verificando…</p>}
                    {erroDoc && <p className="text-[10px] font-medium text-destructive ml-1">{erroDoc}</p>}
                  </div>
                )}

                <div className="space-y-2 text-left">
                  <Label htmlFor="telefone" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">WhatsApp / Telefone</Label>
                  <div className="relative group">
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
                      className="h-12 w-full border-border bg-muted/50 pl-11 text-foreground focus:border-primary/50 focus:ring-primary/20"
                    />
                  </div>
                </div>
                
                <div className="pt-4 border-t border-border/50">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-primary mb-4 flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5" />
                    Endereço da Oficina
                  </h3>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2 text-left">
                      <Label htmlFor="cep" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">CEP</Label>
                      <div className="relative group">
                        {buscandoCep ? (
                          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                            <Loader2 className="h-4 w-4 animate-spin" />
                          </div>
                        ) : (
                          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                            <MapPin className="h-4 w-4" />
                          </div>
                        )}
                        <Input
                          id="cep"
                          value={formatarCep(form.cep)}
                          inputMode="numeric"
                          onChange={(e) => {
                            const v = digitos(e.target.value).slice(0, 8);
                            set("cep", v);
                            if (v.length === 8) buscarCep(v);
                          }}
                          placeholder="00000-000"
                          className="h-12 w-full border-border bg-muted/50 pl-11 text-foreground focus:border-primary/50 focus:ring-primary/20"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2 text-left">
                      <Label htmlFor="endereco_numero" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Número</Label>
                      <div className="relative group">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-primary">
                          <Hash className="h-4 w-4" />
                        </div>
                        <Input
                          id="endereco_numero"
                          ref={numeroInputRef}
                          value={form.endereco_numero}
                          onChange={(e) => set("endereco_numero", e.target.value)}
                          placeholder="123"
                          className="h-12 w-full border-border bg-muted/50 pl-11 text-foreground focus:border-primary/50 focus:ring-primary/20"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 text-left mt-4">
                    <Label htmlFor="endereco" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Endereço (Rua/Av)</Label>
                    <Input
                      id="endereco"
                      value={form.endereco}
                      onChange={(e) => set("endereco", e.target.value)}
                      placeholder="Rua das Flores"
                      className="h-12 w-full border-border bg-muted/50 text-foreground focus:border-primary/50 focus:ring-primary/20"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div className="space-y-2 text-left">
                      <Label htmlFor="bairro" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Bairro</Label>
                      <Input
                        id="bairro"
                        value={form.bairro}
                        onChange={(e) => set("bairro", e.target.value)}
                        placeholder="Centro"
                        className="h-12 w-full border-border bg-muted/50 text-foreground focus:border-primary/50 focus:ring-primary/20"
                        required
                      />
                    </div>
                    <div className="space-y-2 text-left">
                      <Label htmlFor="cidade" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Cidade</Label>
                      <Input
                        id="cidade"
                        value={form.cidade}
                        onChange={(e) => set("cidade", e.target.value)}
                        placeholder="São Paulo"
                        className="h-12 w-full border-border bg-muted/50 text-foreground focus:border-primary/50 focus:ring-primary/20"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div className="space-y-2 text-left">
                      <Label htmlFor="uf" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">UF</Label>
                      <Select value={form.uf} onValueChange={(v) => set("uf", v)}>
                        <SelectTrigger className="h-12 border-border bg-muted/50 text-foreground focus:ring-primary/20">
                          <SelectValue placeholder="UF" />
                        </SelectTrigger>
                        <SelectContent className="bg-popover border-border text-popover-foreground">
                          {UFS.map((uf) => (
                            <SelectItem key={uf} value={uf}>
                              {uf}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2 text-left">
                      <Label htmlFor="complemento" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Compl. (Opcional)</Label>
                      <Input
                        id="complemento"
                        value={form.endereco_complemento}
                        onChange={(e) => set("endereco_complemento", e.target.value)}
                        placeholder="Sala 1"
                        className="h-12 w-full border-border bg-muted/50 text-foreground focus:border-primary/50 focus:ring-primary/20"
                      />
                    </div>
                  </div>
                </div>

                {erro && <p className="text-sm font-medium text-destructive text-center">{erro}</p>}
                <Button 
                  type="submit" 
                  className="h-12 w-full rounded-xl bg-gradient-to-r from-primary to-primary/80 font-bold text-white shadow-lg transition-all hover:scale-[1.01]" 
                  disabled={!!erroDoc || checandoDoc || (docTipo === "cpf" ? somenteDigitos(form.cpf).length !== 11 : somenteDigitos(form.cnpj).length !== 14) || buscandoCep}
                >
                  Continuar <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </form>
            )}

            {etapa === 3 && (
              <form onSubmit={finalizar} className="space-y-6">
                <div className="space-y-2 text-left">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Segmento Principal</Label>
                  <Select value={form.segmento} onValueChange={(v) => set("segmento", v)}>
                    <SelectTrigger className="h-12 border-border bg-muted/50 text-foreground focus:ring-primary/20">
                      <SelectValue placeholder="Selecione seu segmento" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border text-popover-foreground">
                      {SEGMENTOS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 text-left">
                  <Label htmlFor="outro" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">Outro (especifique)</Label>
                  <div className="relative group">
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

                <div className="rounded-xl bg-slate-100 dark:bg-primary/5 p-4 ring-1 ring-slate-200 dark:ring-primary/20">
                  <div className="flex gap-3">
                    <Info className="h-5 w-5 shrink-0 text-slate-700 dark:text-primary" />
                    <p className="text-xs leading-relaxed text-slate-800 dark:text-muted-foreground">
                      <span className="font-bold text-slate-900 dark:text-foreground block mb-1">Dica importante:</span>
                      O segmento ajuda a configurar seus primeiros rótulos, mas você pode alterar tudo depois nas configurações.
                    </p>
                  </div>
                </div>

                {erro && <p className="text-sm font-medium text-destructive text-center">{erro}</p>}
                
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
                  className="h-12 w-full rounded-xl bg-gradient-to-r from-success to-success/80 font-bold text-white shadow-lg shadow-success/20 transition-all hover:scale-[1.01]" 
                  disabled={enviando || (exigeCaptcha && !captchaToken)}
                >
                  {enviando ? <Loader2 className="h-5 w-5 animate-spin" /> : "Finalizar Cadastro"}
                </Button>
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
