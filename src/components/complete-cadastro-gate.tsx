import { useEffect, useState } from "react";
import { Loader2, Save, User, Building2, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/logo";
import { nomeCompletoValido, type DadosCobranca as DadosCobrancaType } from "@/lib/cobranca";
import { useAcesso } from "@/hooks/use-acesso";
import { useServerFn } from "@tanstack/react-start";
import { obterDadosCobranca, salvarDadosCobranca } from "@/lib/assinatura-asaas.functions";
import { supabase } from "@/integrations/supabase/client";

export function CompleteCadastroGate({ children }: { children: React.ReactNode }) {
  const { contexto, isLoading, falhou, recarregar } = useAcesso();
  const carregar = useServerFn(obterDadosCobranca);
  const salvar = useServerFn(salvarDadosCobranca);

  const [form, setForm] = useState<DadosCobrancaType | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [pronto, setPronto] = useState(false);

  // Rede de segurança: nunca deixar o app preso no spinner.
  useEffect(() => {
    const t = setTimeout(() => setPronto(true), 8000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (isLoading) return;
    // Sem contexto (erro de rede/consulta) → libera o app em vez de travar.
    if (falhou || !contexto) {
      setPronto(true);
      return;
    }

    const dadosMapeados: DadosCobrancaType = {
      responsavel: (contexto as any).organizacao_responsavel || "",
      documento: (contexto as any).organizacao_cpf || (contexto as any).organizacao_cnpj || "",
      email: (contexto as any).organizacao_email || "",
      telefone: (contexto as any).organizacao_telefone || "",
      cep: (contexto as any).organizacao_cep || "",
      endereco: (contexto as any).organizacao_endereco || "",
      endereco_numero: (contexto as any).organizacao_endereco_numero || "",
      endereco_complemento: "",
      bairro: (contexto as any).organizacao_bairro || "",
      cidade: (contexto as any).organizacao_cidade || "",
      uf: (contexto as any).organizacao_uf || "",
    };

    // Para entrar no sistema só o nome do responsável é necessário.
    // CPF/CNPJ e endereço são pedidos na etapa de assinatura.
    const completo = nomeCompletoValido(dadosMapeados.responsavel);

    if (completo) {
      setPronto(true);
      return;
    }


    void carregar({})
      .then((r) => setForm(r.dados))
      .catch(() => setPronto(true));
  }, [contexto, isLoading, falhou, carregar]);

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;

    const erros = nomeCompletoValido(form.responsavel)
      ? ({} as Record<string, string>)
      : ({ responsavel: "Informe seu nome completo." } as Record<string, string>);
    if (Object.keys(erros).length > 0) {
      const labels: any = {
        responsavel: "Nome completo",
        documento: "CPF ou CNPJ",
        email: "E-mail",
        telefone: "Telefone",
        cep: "CEP",
        endereco: "Endereço",
        endereco_numero: "Número",
        bairro: "Bairro",
        cidade: "Cidade",
        uf: "UF"
      };
      const faltante = Object.keys(erros).map(k => labels[k] || k)[0];
      toast.error(`Por favor, preencha: ${faltante}`);
      return;
    }

    setSalvando(true);
    try {
      const r = await salvar({ data: { dados: form, apenasBasico: true } });
      if (!r.ok) throw new Error(r.mensagem || "Erro ao salvar");
      toast.success("Cadastro atualizado com sucesso!");
      await recarregar();
      setPronto(true);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSalvando(false);
    }
  }

  if (!pronto && !form) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!pronto && form) {
    const erros = nomeCompletoValido(form.responsavel)
      ? ({} as Record<string, string>)
      : ({ responsavel: "Informe seu nome completo." } as Record<string, string>);
    const campos = Object.keys(erros) as (keyof DadosCobrancaType)[];

    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
        <div className="relative w-full max-w-[500px]">
          <div className="absolute -inset-1 rounded-[24px] bg-primary/10 blur-2xl" />
          
          <Card className="relative overflow-hidden rounded-[24px] border border-primary/20 bg-card/80 shadow-2xl backdrop-blur-xl">
            <CardHeader className="text-center pb-2">
              <Logo variante="completa-escura" className="mx-auto h-10 w-auto" />
              <CardTitle className="mt-6 text-xl font-bold">Complete seu cadastro</CardTitle>
              <p className="mt-2 text-sm text-muted-foreground">
                Para sua segurança e conformidade, precisamos de alguns dados que estão faltando.
              </p>
            </CardHeader>
            
            <CardContent className="pt-6">
              <form onSubmit={handleSalvar} className="space-y-4">
                {campos.includes("responsavel") && (
                  <div className="space-y-1.5">
                    <Label htmlFor="comp-nome" className="text-xs font-semibold uppercase tracking-wider text-slate-400 ml-1">
                      Nome Completo
                    </Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                      <Input
                        id="comp-nome"
                        className="pl-9 h-11 rounded-xl bg-muted/50 focus:ring-primary/20"
                        value={form.responsavel}
                        onChange={e => setForm({ ...form, responsavel: e.target.value })}
                        placeholder="Nome e sobrenome"
                        required
                      />
                    </div>
                  </div>
                )}

                {/* Se faltarem muitos dados de endereço, mostramos o aviso */}
                {campos.some(c => ["cep", "endereco", "cidade"].includes(c)) && (
                  <div className="rounded-xl bg-primary/5 p-4 border border-primary/10">
                    <div className="flex items-start gap-3">
                      <Building2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-foreground">Dados da Oficina</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Detectamos que seu endereço ou documentos não estão completos. Por favor, atualize-os nas configurações do sistema ou no checkout do plano.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {campos.filter(c => c !== "responsavel" && !["cep", "endereco", "endereco_numero", "bairro", "cidade", "uf", "documento", "email", "telefone"].includes(c)).map(campo => (
                   <div key={campo} className="space-y-1.5">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-slate-400 ml-1">
                      {campo}
                    </Label>
                    <Input
                      className="h-11 rounded-xl bg-muted/50 focus:ring-primary/20"
                      value={(form as any)[campo]}
                      onChange={e => setForm({ ...form, [campo]: e.target.value })}
                      required
                    />
                  </div>
                ))}

                {/* Se faltar qualquer dado de cobrança além do nome, redireciona o preenchimento para lá */}
                {campos.some(c => c !== "responsavel") && (
                  <p className="text-[10px] text-center text-muted-foreground">
                    Dados de endereço e documentos podem ser completados na aba Configurações.
                  </p>
                )}

                <div className="pt-4 space-y-3">
                  <Button 
                    type="submit" 
                    className="w-full h-12 rounded-xl bg-primary font-bold shadow-lg shadow-primary/20"
                    disabled={salvando}
                  >
                    {salvando ? <Loader2 className="h-5 w-5 animate-spin" /> : "Salvar e Continuar"}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full text-xs text-muted-foreground"
                    onClick={() => void supabase.auth.signOut()}
                  >
                    Sair da conta
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
