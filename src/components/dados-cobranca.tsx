import { useEffect, useState, useCallback, memo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { 
  Loader2, 
  Save, 
  User, 
  FileText, 
  Mail, 
  Phone, 
  MapPin, 
  Hash, 
  Square, 
  Building2, 
  Flag,
  CreditCard,
  Lock
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  COBRANCA_VAZIA,
  cobrancaCompleta,
  digitos,
  documentoValido,
  emailValido,
  formatarCep,
  formatarDocumento,
  nomeCompletoValido,
  validarCobranca,
  type DadosCobranca as DadosCobrancaType,
} from "@/lib/cobranca";
import { mascararTelefone, normalizarTelefoneEntrada } from "@/lib/telefone";
import {
  obterDadosCobranca,
  salvarDadosCobranca,
} from "@/lib/assinatura-asaas.functions";

type Props = {
  onStatus?: (completo: boolean) => void;
  apenasBasico?: boolean;
};

export const DadosCobranca = memo(({ onStatus, apenasBasico = false }: Props) => {
  const carregar = useServerFn(obterDadosCobranca);
  const salvar = useServerFn(salvarDadosCobranca);

  const [form, setForm] = useState<DadosCobrancaType>(COBRANCA_VAZIA);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [erros, setErros] = useState<Partial<Record<keyof DadosCobrancaType, string>>>({});

  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const r = await carregar({});
        if (!vivo) return;
        setForm(r.dados);
        onStatus?.(cobrancaCompleta(r.dados));
      } catch {
        // sem permissão (não é dono) — o card não é exibido nesse caso
      } finally {
        if (vivo) setCarregando(false);
      }
    })();
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buscarCep = useCallback(async (valor: string) => {
    const cep = digitos(valor);
    if (cep.length !== 8) return;
    setBuscandoCep(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const d = (await r.json()) as Record<string, string> & { erro?: boolean };
      if (d?.erro) return;
      setForm((f) => ({
        ...f,
        endereco: d["logradouro"] || f.endereco || "",
        bairro: d["bairro"] || f.bairro || "",
        cidade: d["localidade"] || f.cidade,
        uf: (d["uf"] || f.uf).toUpperCase(),
      }));
    } catch {
      // preenchimento manual continua disponível
    } finally {
      setBuscandoCep(false);
    }
  }, []);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    
    // Se for apenas básico, validamos apenas os campos essenciais manualmente antes de enviar
    if (apenasBasico) {
      const problemas: Partial<Record<keyof DadosCobrancaType, string>> = {};
      if (!nomeCompletoValido(form.responsavel)) problemas.responsavel = "Informe seu nome completo.";
      if (!documentoValido(form.documento)) problemas.documento = "Informe um documento válido.";
      if (!emailValido(form.email)) problemas.email = "Informe um e-mail válido.";
      if (digitos(form.telefone).length < 10) problemas.telefone = "Informe um telefone válido.";
      
      setErros(problemas);
      if (Object.keys(problemas).length) {
        toast.error("Preencha os dados básicos corretamente.");
        return;
      }
    } else {
      const problemas = validarCobranca(form);
      setErros(problemas);
      if (Object.keys(problemas).length) {
        toast.error("Revise os campos destacados.");
        return;
      }
    }
    setSalvando(true);
    try {
      const r = await salvar({ data: { dados: form, apenasBasico } });
      if (!r.ok) {
        setErros(r.erros ?? {});
        toast.error(r.mensagem || "Não foi possível salvar.");
        return;
      }
      toast.success("Dados de cobrança salvos.");
      onStatus?.(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <Card className="border-border/50 bg-card/50">
        <CardContent className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-success" /> 
          Carregando dados de cobrança...
        </CardContent>
      </Card>
    );
  }

  const InputModern = ({ 
    id, 
    label, 
    icon: Icon, 
    error, 
    className,
    ...props 
  }: any) => (
    <div className={`space-y-1.5 ${className}`}>
      <Label htmlFor={id} className="text-xs font-medium text-muted-foreground ml-1">
        {label}
      </Label>
      <div className="relative group">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-success transition-colors">
          <Icon className="h-4 w-4" />
        </div>
        <Input
          id={id}
          className={`safari-input-fix pl-9 bg-background/50 border-border/50 rounded-xl transition-all focus-visible:ring-success/20 focus-visible:border-success text-base ${error ? 'border-destructive/50' : ''}`}
          {...props}
        />
      </div>
      {error && <p className="text-[10px] text-destructive ml-1">{error}</p>}
    </div>
  );

  const faltamDadosPessoais = !form.responsavel || !form.documento || !form.email || !form.telefone;
  const faltamDadosEndereco = !form.cep || !form.endereco || !form.endereco_numero || !form.bairro || !form.cidade || !form.uf;
  const exibirCamposFaltantes = !apenasBasico && (faltamDadosEndereco || buscandoCep);

  return (
    <Card className="border-border/50 bg-card/50 shadow-xl shadow-black/20">
      <CardHeader className="pb-6 border-b border-border/10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10">
              <Building2 className="h-5 w-5 text-success" />
            </div>
            <div>
              <CardTitle className="text-lg font-bold">Dados de cobrança</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5 max-w-md">
                {apenasBasico
                  ? "Confirme os dados do titular para emitir a cobrança."
                  : "Complete apenas o que falta para liberar o pagamento com cartão."}
              </p>
            </div>

          </div>
          
          <div className="hidden sm:flex items-start gap-2 rounded-xl bg-background/30 p-2.5 border border-border/20">
            <Lock className="h-3.5 w-3.5 text-success mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold text-foreground leading-none">Checkout Seguro</p>
              <p className="text-[9px] text-muted-foreground leading-none">Ambiente criptografado.</p>
            </div>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="pt-6">
        <form className="space-y-6" onSubmit={(e) => void enviar(e)}>
          <div className="grid gap-4 sm:grid-cols-6">
            {/* Dados Pessoais - Apenas se faltarem */}
            {faltamDadosPessoais && (
              <>
                {!form.responsavel && (
                  <InputModern
                    id="cob-responsavel"
                    label="Nome completo"
                    icon={User}
                    className="sm:col-span-3"
                    value={form.responsavel}
                    onChange={(e: any) => setForm(f => ({ ...f, responsavel: e.target.value }))}
                    error={erros.responsavel}
                  />
                )}
                {!form.documento && (
                  <InputModern
                    id="cob-documento"
                    label="CPF ou CNPJ"
                    icon={FileText}
                    className="sm:col-span-3"
                    value={formatarDocumento(form.documento)}
                    onChange={(e: any) => setForm((f) => ({ ...f, documento: digitos(e.target.value) }))}
                    error={erros.documento}
                  />
                )}
                {!form.email && (
                  <InputModern
                    id="cob-email"
                    label="E-mail"
                    icon={Mail}
                    className="sm:col-span-3"
                    value={form.email}
                    onChange={(e: any) => setForm(f => ({ ...f, email: e.target.value }))}
                    error={erros.email}
                  />
                )}
                {!form.telefone && (
                  <InputModern
                    id="cob-telefone"
                    label="Telefone com DDD"
                    icon={Phone}
                    className="sm:col-span-3"
                    value={mascararTelefone(form.telefone)}
                    onChange={(e: any) => setForm(f => ({ ...f, telefone: normalizarTelefoneEntrada(e.target.value) }))}
                    error={erros.telefone}
                  />
                )}
              </>
            )}

            {/* Endereço - CEP e Número sempre se faltarem. O resto só se faltar ou CEP falhar */}
            {!apenasBasico && (faltamDadosEndereco || exibirCamposFaltantes) && (
              <>
                {(!form.cep || exibirCamposFaltantes) && (
                  <InputModern
                    id="cob-cep"
                    label="CEP"
                    icon={MapPin}
                    className="sm:col-span-3"
                    value={formatarCep(form.cep)}
                    onChange={(e: any) => setForm((f) => ({ ...f, cep: digitos(e.target.value) }))}
                    onBlur={(e: any) => {
                      const v = digitos(e.target.value);
                      if (v.length === 8) void buscarCep(v);
                    }}
                    error={erros.cep}
                  />
                )}
                
                {(!form.endereco_numero || exibirCamposFaltantes) && (
                  <InputModern
                    id="cob-numero"
                    label="Número"
                    icon={Hash}
                    className="sm:col-span-3"
                    value={form.endereco_numero}
                    onChange={(e: any) => setForm(f => ({ ...f, endereco_numero: e.target.value }))}
                    error={erros.endereco_numero}
                  />
                )}

                {(exibirCamposFaltantes || !form.endereco) && (
                  <InputModern
                    id="cob-endereco"
                    label="Endereço"
                    icon={MapPin}
                    className="sm:col-span-6"
                    value={form.endereco}
                    onChange={(e: any) => setForm(f => ({ ...f, endereco: e.target.value }))}
                    error={erros.endereco}
                  />
                )}

                <InputModern
                  id="cob-complemento"
                  label="Complemento (opcional)"
                  icon={Square}
                  className="sm:col-span-6"
                  value={form.endereco_complemento}
                  onChange={(e: any) => setForm(f => ({ ...f, endereco_complemento: e.target.value }))}
                />

                {(exibirCamposFaltantes || !form.bairro || !form.cidade || !form.uf) && (
                  <>
                    <InputModern
                      id="cob-bairro"
                      label="Bairro"
                      icon={Building2}
                      className="sm:col-span-2"
                      value={form.bairro}
                      onChange={(e: any) => setForm(f => ({ ...f, bairro: e.target.value }))}
                      error={erros.bairro}
                    />
                    <InputModern
                      id="cob-cidade"
                      label="Cidade"
                      icon={MapPin}
                      className="sm:col-span-3"
                      value={form.cidade}
                      onChange={(e: any) => setForm(f => ({ ...f, cidade: e.target.value }))}
                      error={erros.cidade}
                    />
                    <InputModern
                      id="cob-uf"
                      label="UF"
                      icon={Flag}
                      className="sm:col-span-1"
                      value={form.uf}
                      onChange={(e: any) => setForm(f => ({ ...f, uf: e.target.value.toUpperCase().slice(0, 2) }))}
                      error={erros.uf}
                    />
                  </>
                )}
              </>
            )}
          </div>

          {(faltamDadosPessoais || (!apenasBasico && faltamDadosEndereco) || salvando) && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-4 border-t border-border/10">
            <Button 
              type="submit" 
              disabled={salvando}
              className="h-11 px-8 rounded-xl bg-gradient-to-r from-success to-success/80 hover:from-success/90 hover:to-success transition-all shadow-lg shadow-success/10 group"
            >
              {salvando ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4 group-hover:scale-110 transition-transform" />
              )}
              {apenasBasico || cobrancaCompleta(form) ? "Confirmar e Continuar" : "Salvar e Continuar"}
            </Button>
            
            <div className="flex items-center gap-2 text-muted-foreground ml-1">
              <Lock className="h-3.5 w-3.5" />
              <span className="text-[11px] font-medium">Dados processados em ambiente seguro.</span>
            </div>
          </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
});

DadosCobranca.displayName = "DadosCobranca";