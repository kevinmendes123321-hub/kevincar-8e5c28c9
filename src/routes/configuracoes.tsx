import { useMemo, useEffect, useState, useRef } from "react";
import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save, Settings, Crown, ChevronRight, Monitor, MessageCircle, MapPin, Hash, Building2 } from "lucide-react";
import { toast } from "sonner";

import { salvarMetaFaturamento } from "@/lib/financeiro.functions";
import { atualizarDadosOficina } from "@/lib/organizacao.functions";
import { useAcesso } from "@/hooks/use-acesso";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TemaSeletor } from "@/components/tema-toggle";
import { ExpedienteCard } from "@/components/expediente-card";
import { AgendaConfigCard } from "@/components/agenda-config-card";
import { MensagensConfigCard } from "@/components/mensagens-config-card";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOrganizacao } from "@/lib/servicos-catalogo";
import { mascaraMoeda, moedaParaCampo, parseMoeda } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { digitos, formatarCep, UFS, validarCobranca } from "@/lib/cobranca";
import { obterDadosCobranca, salvarDadosCobranca } from "@/lib/assinatura-asaas.functions";
import { mascararTelefone } from "@/lib/telefone";
import { SEGMENTOS } from "@/lib/onboarding.server";


export const Route = createFileRoute("/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações | Gestor Pro" },
      {
        name: "description",
        content: "Defina a meta de faturamento, expediente e mensagens.",
      },
      { property: "og:title", content: "Configurações | Gestor Pro" },
      { property: "og:description", content: "Gerencie as configurações da sua oficina." },
    ],
  }),
  component: ConfiguracoesPage,
});

function ConfiguracoesPage() {
  const { contexto, carregando: carregandoAcesso, falhou: falhouAcesso } = useAcesso();
  const { data: org, isLoading: isLoadingOrg, error: errorOrg } = useOrganizacao();

  if (carregandoAcesso || isLoadingOrg) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600 mx-auto" />
          <p className="text-sm text-muted-foreground animate-pulse">Carregando configurações...</p>
        </div>
      </div>
    );
  }

  if (falhouAcesso || errorOrg || !contexto?.organization_id) {
    return (
      <Card className="border-destructive/20 bg-destructive/5 dark:bg-destructive/10">
        <CardContent className="p-8 text-center space-y-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive mx-auto">
            <Monitor className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-bold text-foreground">Não foi possível carregar as configurações</h3>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto">
              Verifique se você possui um vínculo ativo com a sua oficina ou tente recarregar a página.
            </p>
          </div>
          <Button onClick={() => window.location.reload()} variant="outline" className="gap-2">
            Recarregar página
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6 pb-10 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 dark:bg-emerald-950/30 dark:border-emerald-900/50 dark:text-emerald-500">
          <Settings className="h-6 w-6" />
        </div>
        <PageHeader
          title="Configurações"
          subtitle={`Gerencie as preferências e metas da oficina ${contexto.organizacao_nome || "Gestor Pro"}`}
        />
      </div>

      <Tabs defaultValue="geral" className="space-y-6">
        <TabsList className="bg-slate-100 dark:bg-emerald-950/20 p-1 rounded-xl w-full sm:w-auto overflow-x-auto justify-start inline-flex whitespace-nowrap border border-slate-200 dark:border-emerald-900/20">
          <TabsTrigger value="geral" className="rounded-lg px-6 py-2 data-[state=active]:bg-white dark:data-[state=active]:bg-emerald-900/40 font-bold text-xs uppercase tracking-wider transition-all">
            Geral
          </TabsTrigger>
          <TabsTrigger value="mensagens" className="rounded-lg px-6 py-2 data-[state=active]:bg-white dark:data-[state=active]:bg-emerald-900/40 font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2">
            <MessageCircle className="h-3.5 w-3.5" />
            Mensagens
          </TabsTrigger>
          <TabsTrigger value="dados" className="rounded-lg px-6 py-2 data-[state=active]:bg-white dark:data-[state=active]:bg-emerald-900/40 font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5" />
            Dados
          </TabsTrigger>
        </TabsList>

        <TabsContent value="geral" className="space-y-6 mt-0">
          <Card className="overflow-hidden border-border bg-card shadow-sm rounded-2xl dark:border-emerald-900/20 dark:bg-card/50">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 shrink-0 dark:bg-emerald-950/50 dark:border-emerald-900/50 dark:text-emerald-500">
                  <Crown className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-bold text-foreground">Plano e assinatura</p>
                  <p className="text-sm text-muted-foreground">
                    Veja a situação da sua assinatura, compare os planos e faça upgrade.
                  </p>
                </div>
              </div>
              <Button asChild variant="outline" size="sm" className="border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50 dark:text-emerald-400 group">
                <Link to="/plano" className="flex items-center gap-2">
                  Ver meu plano
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-sm rounded-2xl overflow-hidden dark:border-emerald-900/20 dark:bg-card/50">
            <CardHeader className="border-b border-border pb-4 dark:border-emerald-900/10">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:border-emerald-900/50 dark:text-emerald-500">
                  <Monitor className="h-5 w-5" />
                </div>
                <CardTitle className="text-base font-bold">Aparência</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              <p className="text-sm text-slate-800 dark:text-muted-foreground leading-relaxed">
                Escolha o tema da interface. "Sistema" segue a configuração do seu aparelho.
              </p>
              <TemaSeletor />
            </CardContent>
          </Card>

          <DadosOficinaCard />
          <ExpedienteCard />
          <AgendaConfigCard />
          <MetaMensalCard />
        </TabsContent>

        <TabsContent value="mensagens" className="mt-0">
          <MensagensConfigCard />
        </TabsContent>

        <TabsContent value="dados" className="mt-0">
          <DadosConfigCard />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function DadosOficinaCard() {
  const { data: org, isLoading } = useOrganizacao();
  const { contexto, pode } = useAcesso();
  const queryClient = useQueryClient();
  const salvar = useServerFn(atualizarDadosOficina);

  const [form, setForm] = useState({
    nome: "",
    responsavel: "",
    telefone: "",
    email: "",
    segmento: "",
    segmento_outro: "",
  });
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (org) {
      setForm({
        nome: org.nome ?? "",
        responsavel: contexto?.organizacao_responsavel ?? "",
        telefone: mascararTelefone(contexto?.organizacao_telefone),
        email: contexto?.organizacao_email ?? "",
        segmento: (org as any)?.tipo_negocio ?? "",
        segmento_outro: (org as any)?.tipo_negocio_outro ?? "",
      });
    }
  }, [org, contexto]);


  const set = (campo: keyof typeof form, valor: string) =>
    setForm((f) => ({ ...f, [campo]: valor }));

  async function handleSalvar() {
    setSalvando(true);
    try {
      await salvar({
        data: {
          dados: {
            nome: form.nome,
            responsavel: form.responsavel,
            telefone: form.telefone,
            email: form.email,
            segmento: form.segmento,
            segmento_outro: form.segmento_outro,
          },

        },
      });
      queryClient.invalidateQueries({ queryKey: ["organizacao-atual"] });
      queryClient.invalidateQueries({ queryKey: ["contexto-acesso"] });
      toast.success("Dados da oficina atualizados.");
    } catch (error: any) {
      toast.error(error?.message || "Erro ao salvar dados da oficina.");
    } finally {
      setSalvando(false);
    }
  }

  if (isLoading) {
    return (
      <Card className="border-border bg-card shadow-sm rounded-2xl overflow-hidden dark:border-emerald-900/20 dark:bg-card/50">
        <CardContent className="p-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border bg-card shadow-sm rounded-2xl overflow-hidden dark:border-emerald-900/20 dark:bg-card/50">
      <CardHeader className="border-b border-border pb-4 dark:border-emerald-900/10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:border-emerald-900/50 dark:text-emerald-500">
            <Building2 className="h-5 w-5" />
          </div>
          <CardTitle className="text-base font-bold">Dados da Oficina / Negócio</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 p-5">
        <p className="text-sm text-slate-800 dark:text-muted-foreground leading-relaxed">
          Mantenha as informações principais da sua oficina atualizadas. Elas aparecem no cabeçalho e no menu lateral.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5 md:col-span-2">
            <Label className="text-xs font-semibold uppercase tracking-wider">Nome da Oficina / Empresa</Label>
            <Input
              value={form.nome}
              onChange={(e) => set("nome", e.target.value)}
              placeholder="Ex: Oficina do João"
              disabled={!pode("configuracoes.editar")}
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <Label className="text-xs font-semibold uppercase tracking-wider">Nome do Responsável</Label>
            <Input
              value={form.responsavel}
              onChange={(e) => set("responsavel", e.target.value)}
              placeholder="Ex: João da Silva"
              disabled={!pode("configuracoes.editar")}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wider">Telefone / WhatsApp comercial</Label>
            <Input
              value={form.telefone}
              onChange={(e) => set("telefone", mascararTelefone(e.target.value))}
              placeholder="(00) 00000-0000"
              type="tel"
              disabled={!pode("configuracoes.editar")}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wider">E-mail comercial</Label>
            <Input
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              placeholder="email@exemplo.com"
              type="email"
              disabled={!pode("configuracoes.editar")}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wider">Tipo de negócio</Label>
            <Select
              value={form.segmento}
              onValueChange={(v) => set("segmento", v)}
              disabled={!pode("configuracoes.editar")}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione o segmento" />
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
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">Descreva o segmento</Label>
              <Input
                value={form.segmento_outro}
                onChange={(e) => set("segmento_outro", e.target.value)}
                placeholder="Ex: Assistência técnica"
                disabled={!pode("configuracoes.editar")}
              />
            </div>
          )}
        </div>

        {!pode("configuracoes.editar") && (
          <p className="text-xs text-muted-foreground">
            Somente o proprietário ou gerente da sua empresa pode alterar estes dados.
          </p>
        )}


        {pode("configuracoes.editar") && (
          <div className="pt-2 flex justify-end">
            <Button
              onClick={handleSalvar}
              disabled={salvando || !form.nome.trim()}
              className="bg-primary hover:bg-primary-dark text-primary-foreground rounded-xl px-8 shadow-lg"
            >
              {salvando ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Salvar Dados da Oficina
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MetaMensalCard() {
  const location = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (location.hash !== "#meta-mensal" || !inputRef.current) return;

    inputRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    inputRef.current.focus();
    
    const input = inputRef.current;
    input.classList.add("ring-2", "ring-primary", "ring-offset-2");
    const timer = setTimeout(() => {
      input.classList.remove("ring-2", "ring-primary", "ring-offset-2");
    }, 2000);
    return () => clearTimeout(timer);
  }, [location.hash]);

  const { data: org, isLoading } = useOrganizacao();
  const { pode } = useAcesso();

  const [meta, setMeta] = useState("");
  const [salvando, setSalvando] = useState(false);
  const queryClient = useQueryClient();
  const salvarMeta = useServerFn(salvarMetaFaturamento);

  useEffect(() => {
    if (org?.meta_faturamento_mensal) {
      setMeta(mascaraMoeda(String(org.meta_faturamento_mensal)));
    }
  }, [org]);

  async function handleSalvar() {
    setSalvando(true);
    try {
      const valor = parseMoeda(meta);
      await salvarMeta({ data: { meta: valor } });
      queryClient.invalidateQueries({ queryKey: ["organizacao-atual"] });
      toast.success("Meta de faturamento atualizada.");
    } catch (error) {
      toast.error("Erro ao salvar meta.");
    } finally {
      setSalvando(false);
    }
  }

  if (isLoading) {
    return (
      <Card className="border-border bg-card shadow-sm rounded-2xl overflow-hidden dark:border-emerald-900/20 dark:bg-card/50">
        <CardContent className="p-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card id="meta-mensal" className="border-border bg-card shadow-sm rounded-2xl overflow-hidden dark:border-emerald-900/20 dark:bg-card/50">
      <CardHeader className="border-b border-border pb-4 dark:border-emerald-900/10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:border-emerald-900/50 dark:text-emerald-500">
            <Save className="h-5 w-5" />
          </div>
          <CardTitle className="text-base font-bold">Meta do mês</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-5">
        <p className="text-sm text-slate-800 dark:text-muted-foreground leading-relaxed">
          Defina sua meta de faturamento mensal para acompanhar o progresso no dashboard.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 space-y-1.5">
            <Label className="text-xs font-semibold text-slate-900 dark:text-muted-foreground uppercase tracking-wider">Valor da Meta (R$)</Label>
            <Input
              ref={inputRef}
              value={meta}
              onChange={(e) => setMeta(mascaraMoeda(e.target.value))}
              placeholder="R$ 0,00"
              className="border-slate-200 bg-white text-slate-900 focus-visible:ring-emerald-500 dark:border-emerald-900/30 dark:bg-emerald-950/10 dark:text-foreground dark:focus-visible:ring-emerald-500 transition-all"
            />
          </div>
          {pode("configuracoes.editar") && (
            <Button 
              onClick={handleSalvar} 
              disabled={salvando}
              className="sm:self-end bg-primary hover:bg-primary-dark text-primary-foreground rounded-lg px-8 shadow-lg shadow-primary/20 dark:shadow-emerald-900/20"
            >
              {salvando ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Salvar Meta
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function DadosConfigCard() {
  const { data: orgData, isLoading } = useQuery({
    queryKey: ["dados-cobranca-org"],
    queryFn: () => obterDadosCobranca({}),
  });

  const [form, setForm] = useState({
    responsavel: "",
    documento: "",
    email: "",
    telefone: "",
    cep: "",
    endereco: "",
    endereco_numero: "",
    endereco_complemento: "",
    bairro: "",
    cidade: "",
    uf: "",
  });

  const [salvando, setSalvando] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const queryClient = useQueryClient();
  const salvar = useServerFn(salvarDadosCobranca);

  useEffect(() => {
    if (orgData?.dados) {
      setForm(orgData.dados);
    }
  }, [orgData]);

  const set = (campo: keyof typeof form, valor: string) =>
    setForm((f) => ({ ...f, [campo]: valor }));

  const onUfChange = (v: string) => set("uf", v);

  async function buscarCep(cepValor: string) {
    const v = digitos(cepValor);
    if (v.length !== 8) return;
    setBuscandoCep(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${v}/json/`);
      const data = await response.json();
      if (!data.erro) {
        setForm(prev => ({
          ...prev,
          endereco: data.logradouro || prev.endereco,
          bairro: data.bairro || prev.bairro,
          cidade: data.localidade || prev.cidade,
          uf: data.uf || prev.uf,
        }));
      }
    } catch (err) {
      console.error("Erro ao buscar CEP:", err);
    } finally {
      setBuscandoCep(false);
    }
  }

  async function handleSalvar() {
    const erros = validarCobranca(form);
    if (Object.keys(erros).length > 0) {
      toast.error("Por favor, preencha todos os campos obrigatórios corretamente.");
      return;
    }

    setSalvando(true);
    try {
      const res = await salvar({ data: { dados: form as any } });
      if (res.ok) {
        toast.success("Dados e endereço atualizados.");
        queryClient.invalidateQueries({ queryKey: ["dados-cobranca-org"] });
        queryClient.invalidateQueries({ queryKey: ["organizacao-atual"] });
      } else {
        toast.error(res.mensagem || "Erro ao salvar dados.");
      }
    } catch (error) {
      toast.error("Erro ao salvar dados.");
    } finally {
      setSalvando(false);
    }
  }

  if (isLoading) {
    return (
      <Card className="border-border bg-card shadow-sm rounded-2xl overflow-hidden dark:border-emerald-900/20 dark:bg-card/50">
        <CardContent className="p-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border bg-card shadow-sm rounded-2xl overflow-hidden dark:border-emerald-900/20 dark:bg-card/50">
      <CardHeader className="border-b border-border pb-4 dark:border-emerald-900/10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:border-emerald-900/50 dark:text-emerald-500">
            <MapPin className="h-5 w-5" />
          </div>
          <CardTitle className="text-base font-bold">Dados e Endereço</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-8 p-5">
        {/* 1. DADOS PESSOAIS */}
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-500 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-[10px] dark:bg-emerald-900/30">1</span>
            DADOS PESSOAIS
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">Nome completo do responsável</Label>
              <Input
                value={form.responsavel}
                onChange={(e) => set("responsavel", e.target.value)}
                placeholder="Ex: João da Silva"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">E-mail</Label>
              <Input
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder="email@exemplo.com"
                type="email"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">CPF ou CNPJ</Label>
              <Input
                value={form.documento}
                onChange={(e) => set("documento", digitos(e.target.value).slice(0, 14))}
                placeholder="Apenas números"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">Telefone</Label>
              <Input
                value={form.telefone}
                onChange={(e) => set("telefone", digitos(e.target.value).slice(0, 11))}
                placeholder="Apenas números"
              />
            </div>
          </div>
        </div>

        {/* 2. ENDEREÇO DA OFICINA */}
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-500 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-[10px] dark:bg-emerald-900/30">2</span>
            ENDEREÇO DA OFICINA
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">CEP</Label>
              <div className="relative">
                <Input
                  value={formatarCep(form.cep)}
                  onChange={(e) => {
                    const v = digitos(e.target.value).slice(0, 8);
                    set("cep", v);
                    if (v.length === 8) buscarCep(v);
                  }}
                  placeholder="00000-000"
                  disabled={buscandoCep}
                />
                {buscandoCep && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">Número</Label>
              <Input
                value={form.endereco_numero}
                onChange={(e) => set("endereco_numero", e.target.value)}
                placeholder="123"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wider">Endereço (Rua/Av)</Label>
            <Input
              value={form.endereco}
              onChange={(e) => set("endereco", e.target.value)}
              placeholder="Rua Exemplo"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">Bairro</Label>
              <Input
                value={form.bairro}
                onChange={(e) => set("bairro", e.target.value)}
                placeholder="Bairro"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">Cidade</Label>
              <Input
                value={form.cidade}
                onChange={(e) => set("cidade", e.target.value)}
                placeholder="Cidade"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">UF</Label>
              <Select value={form.uf} onValueChange={onUfChange}>
                <SelectTrigger>
                  <SelectValue placeholder="UF" />
                </SelectTrigger>
                <SelectContent>
                  {UFS.map(uf => (
                    <SelectItem key={uf} value={uf}>{uf}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">Complemento (opcional)</Label>
              <Input
                value={form.endereco_complemento}
                onChange={(e) => set("endereco_complemento", e.target.value)}
                placeholder="Ex: Sala 2"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-border flex justify-end">
          <Button 
            onClick={handleSalvar} 
            disabled={salvando}
            className="bg-primary hover:bg-primary-dark text-white rounded-xl px-8 shadow-lg"
          >
            {salvando ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            Salvar Alterações
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
