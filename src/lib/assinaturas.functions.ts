import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CNPJ_DUPLICADO, normalizarCnpj } from "@/lib/cnpj";
import {
  parseAcao,
  parseArquivar,
  parseEditarAssinatura,
  parseNovoAssinante,
  parseOrgId,
  parsePagamento,
  somarMeses,
  type Plano,
  type StatusAssinatura,
} from "@/lib/assinaturas.server";
import { brl } from "@/lib/utils";


type Ctx = { supabase: any; userId: string; claims: Record<string, unknown> };

async function exigirAdminGeral(context: Ctx) {
  const { data, error } = await context.supabase.rpc("is_super_admin", {
    _user_id: context.userId,
  });
  if (error || !data) throw new Error("Acesso restrito ao administrador geral.");
  return (context.claims["email"] as string | undefined) ?? null;
}

async function registrar(
  context: Ctx,
  adminEmail: string | null,
  entrada: {
    organization_id: string;
    acao: string;
    plano_anterior?: Plano | null;
    plano_novo?: Plano | null;
    status_anterior?: StatusAssinatura | null;
    status_novo?: StatusAssinatura | null;
    detalhes?: string | null;
  },
) {
  await context.supabase.from("subscription_history").insert({
    ...entrada,
    admin_user_id: context.userId,
    admin_email: adminEmail,
  });
}

export const getContextoAcesso = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as unknown as Ctx;

    // Start independent requests in parallel
    const adminPromise = ctx.supabase.rpc("is_super_admin", { _user_id: ctx.userId });
    const membroPromise = ctx.supabase
      .from("organization_members")
      .select("organization_id, role, ativo, organizations(nome, responsavel, telefone, email, cnpj, cpf, cep, endereco, endereco_numero, bairro, cidade, uf, tipo_negocio, tipo_negocio_outro)")
      .eq("user_id", ctx.userId)
      .maybeSingle();

    const [{ data: admin }, { data: membro }] = await Promise.all([
      adminPromise,
      membroPromise,
    ]);

    let assinatura: any = null;
    let permissoes: string[] = [];

    // These depend on 'membro', so they must wait for it, but can run in parallel with each other
    if (membro?.organization_id) {
      const syncPromise = ctx.supabase.rpc("sincronizar_vencimento_assinatura", {
        _org: membro.organization_id,
      });
      
      const subPromise = ctx.supabase
        .from("subscriptions")
        .select("*")
        .eq("organization_id", membro.organization_id)
        .maybeSingle();

      const permPromise = membro.role 
        ? ctx.supabase.from("role_permissions").select("permission").eq("role", membro.role)
        : Promise.resolve({ data: [] });

      const [, { data: subData }, { data: permData }] = await Promise.all([
        syncPromise,
        subPromise,
        permPromise,
      ]);

      assinatura = subData ?? null;
      permissoes = (permData ?? []).map((p: { permission: string }) => p.permission);
    }


    const isSuperAdmin = Boolean(admin);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    let diasTeste: number | null = null;
    let bloqueado = false;
    let motivo: string | null = null;
    let testeExpirado = false;

    if (!isSuperAdmin && assinatura) {
      if (assinatura.status === "teste") {
        const fim = assinatura.teste_fim ? new Date(`${assinatura.teste_fim}T00:00:00`) : null;
        if (!fim || Number.isNaN(fim.getTime())) {
          // Teste sem data de vencimento não libera acesso indefinido.
          bloqueado = true;
          testeExpirado = true;
          motivo = "Seu teste terminou";
          diasTeste = null;
        } else {
          diasTeste = Math.ceil((fim.getTime() - hoje.getTime()) / 86_400_000);
          if (diasTeste < 0) {
            bloqueado = true;
            testeExpirado = true;
            motivo = "Seu teste terminou";
            diasTeste = null;
          }
        }
      } else if (["vencida", "suspensa", "cancelada"].includes(assinatura.status)) {

        bloqueado = true;
        motivo =
          assinatura.status === "vencida"
            ? "Sua assinatura venceu"
            : assinatura.status === "suspensa"
              ? "Sua assinatura está suspensa"
              : "Sua assinatura foi cancelada";
      }
    }

    // Acesso suspenso pelo proprietário (ex.: downgrade acima do limite):
    // nada é apagado, apenas o acesso fica bloqueado.
    if (!isSuperAdmin && membro && membro.ativo === false) {
      bloqueado = true;
      motivo = "Seu acesso está suspenso pelo proprietário da oficina";
    }

    // Plano efetivo: teste válido vale como Premium; assinatura ativa usa o plano
    // contratado; qualquer outro status não libera recurso nenhum.
    const emTeste = assinatura?.status === "teste" && !testeExpirado;
    const planoEfetivo: string | null = isSuperAdmin
      ? "premium"
      : emTeste
        ? "premium"
        : assinatura?.status === "ativa"
          ? (assinatura.plano ?? null)
          : null;

    let recursos: string[] = [];
    if (planoEfetivo) {
      const { data } = await ctx.supabase
        .from("plan_features")
        .select("feature")
        .eq("plano", planoEfetivo)
        .eq("habilitado", true);
      recursos = (data ?? []).map((r: { feature: string }) => r.feature);
    }

    // Carência: pagamento vencido mas ainda dentro dos 3 dias — avisa sem bloquear.
    let diasCarencia: number | null = null;
    const pagamentoVencido =
      !isSuperAdmin && assinatura?.status === "ativa" && assinatura?.status_pagamento === "vencido";
    if (pagamentoVencido && assinatura?.data_vencimento) {
      const venc = new Date(`${assinatura.data_vencimento}T00:00:00`);
      const passados = Math.floor((hoje.getTime() - venc.getTime()) / 86_400_000);
      diasCarencia = Math.max(0, 3 - passados);
    }

    return {
      isSuperAdmin,
      organization_id: membro?.organization_id ?? null,
      organizacao_nome: (membro as any)?.organizations?.nome ?? null,
      organizacao_responsavel: (membro as any)?.organizations?.responsavel ?? null,
      organizacao_telefone: (membro as any)?.organizations?.telefone ?? null,
      organizacao_email: (membro as any)?.organizations?.email ?? null,
      organizacao_cnpj: (membro as any)?.organizations?.cnpj ?? null,
      organizacao_cpf: (membro as any)?.organizations?.cpf ?? null,
      organizacao_cep: (membro as any)?.organizations?.cep ?? null,
      organizacao_endereco: (membro as any)?.organizations?.endereco ?? null,
      organizacao_endereco_numero: (membro as any)?.organizations?.endereco_numero ?? null,
      organizacao_bairro: (membro as any)?.organizations?.bairro ?? null,
      organizacao_cidade: (membro as any)?.organizations?.cidade ?? null,
      organizacao_uf: (membro as any)?.organizations?.uf ?? null,
      organizacao_segmento:
        ((membro as any)?.organizations?.tipo_negocio_outro as string | null) ||
        ((membro as any)?.organizations?.tipo_negocio as string | null) ||
        null,
      papel: membro?.role ?? null,
      permissoes,
      assinatura,
      recursos,
      plano_efetivo: planoEfetivo,
      em_teste: emTeste,
      dias_teste: diasTeste,
      bloqueado,
      motivo_bloqueio: motivo,
      pagamento_vencido: pagamentoVencido,
      dias_carencia: diasCarencia,
    };


  });

export const listarAssinantes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as unknown as Ctx;
    await exigirAdminGeral(ctx);

    const { data: orgs, error } = await ctx.supabase
      .from("organizations")
      .select("id, nome, responsavel, telefone, email, created_at, arquivada_em")
      .order("created_at", { ascending: false });
    if (error) throw new Error("Não foi possível carregar as oficinas.");

    const { data: subs } = await ctx.supabase.from("subscriptions").select("*");
    const { data: membros } = await ctx.supabase
      .from("organization_members")
      .select("organization_id");

    return (orgs ?? []).map((o: any) => ({
      ...o,
      assinatura: (subs ?? []).find((s: any) => s.organization_id === o.id) ?? null,
      usuarios: (membros ?? []).filter((m: any) => m.organization_id === o.id).length,
    }));
  });

/**
 * Indicadores globais do painel. Receita é apenas dinheiro realmente registrado
 * em assinatura_pagamentos; previsão usa somente assinaturas ativas.
 */
export const resumoAssinaturas = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as unknown as Ctx;
    await exigirAdminGeral(ctx);

    const hoje = new Date();
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    const inicioMes = iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
    const inicioProximo = iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1));
    const inicioSeguinte = iso(new Date(hoje.getFullYear(), hoje.getMonth() + 2, 1));
    const hojeIso = iso(hoje);

    const { data: subs } = await ctx.supabase
      .from("subscriptions")
      .select("organization_id, plano, status, valor_mensal, proxima_cobranca, teste_fim");
    const { data: orgs } = await ctx.supabase
      .from("organizations")
      .select("id, arquivada_em");
    const { data: pagamentos } = await ctx.supabase
      .from("assinatura_pagamentos")
      .select("valor, data_pagamento")
      .gte("data_pagamento", inicioMes)
      .lt("data_pagamento", inicioProximo);

    const arquivadas = new Set(
      (orgs ?? []).filter((o: any) => o.arquivada_em).map((o: any) => o.id as string),
    );
    const lista = (subs ?? []).filter((s: any) => !arquivadas.has(s.organization_id));

    const conta = (status: string) => lista.filter((s: any) => s.status === status).length;
    const testeValido = (s: any) =>
      s.status === "teste" && (!s.teste_fim || s.teste_fim >= hojeIso);

    const ativas = lista.filter((s: any) => s.status === "ativa");
    const previsao = ativas
      .filter(
        (s: any) =>
          !s.proxima_cobranca ||
          (s.proxima_cobranca >= inicioProximo && s.proxima_cobranca < inicioSeguinte),
      )
      .reduce((soma: number, s: any) => soma + Number(s.valor_mensal ?? 0), 0);

    const vencidas = lista.filter((s: any) => s.status === "vencida");

    const porPlano = (["basico", "profissional", "premium"] as const).map((plano) => ({
      plano,
      ativos: lista.filter((s: any) => s.plano === plano && s.status === "ativa").length,
      teste: lista.filter((s: any) => s.plano === plano && testeValido(s)).length,
    }));

    return {
      total: lista.length,
      ativas: ativas.length,
      teste: lista.filter(testeValido).length,
      teste_expirado: lista.filter((s: any) => s.status === "teste" && !testeValido(s)).length,
      vencidas: vencidas.length,
      suspensas: conta("suspensa"),
      canceladas: conta("cancelada"),
      arquivados: arquivadas.size,
      receita_mes: (pagamentos ?? []).reduce(
        (soma: number, p: any) => soma + Number(p.valor ?? 0),
        0,
      ),
      pagamentos_mes: (pagamentos ?? []).length,
      previsao_proximo_mes: previsao,
      em_atraso_valor: vencidas.reduce(
        (soma: number, s: any) => soma + Number(s.valor_mensal ?? 0),
        0,
      ),
      em_atraso_qtd: vencidas.length,
      por_plano: porPlano,
    };
  });


export const detalharAssinante = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseOrgId)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    await exigirAdminGeral(ctx);

    const { data: org } = await ctx.supabase
      .from("organizations")
      .select("*")
      .eq("id", data.organization_id)
      .maybeSingle();
    const { data: assinatura } = await ctx.supabase
      .from("subscriptions")
      .select("*")
      .eq("organization_id", data.organization_id)
      .maybeSingle();
    const { data: historico } = await ctx.supabase
      .from("subscription_history")
      .select("*")
      .eq("organization_id", data.organization_id)
      .order("created_at", { ascending: false });
    const { count } = await ctx.supabase
      .from("organization_members")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", data.organization_id);
    const { data: pagamentos } = await ctx.supabase
      .from("assinatura_pagamentos")
      .select("*")
      .eq("organization_id", data.organization_id)
      .order("data_pagamento", { ascending: false })
      .limit(12);

    return {
      org,
      assinatura,
      historico: historico ?? [],
      usuarios: count ?? 0,
      pagamentos: pagamentos ?? [],
    };
  });


export const criarAssinante = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseNovoAssinante)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    const adminEmail = await exigirAdminGeral(ctx);

    const cnpjDigitos = normalizarCnpj(data.cnpj);
    if (cnpjDigitos) {
      const { data: existente } = await ctx.supabase
        .from("organizations")
        .select("id")
        .eq("cnpj_digitos", cnpjDigitos)
        .maybeSingle();
      if (existente) throw new Error(CNPJ_DUPLICADO);
    }

    const { data: org, error } = await ctx.supabase
      .from("organizations")
      .insert({
        nome: data.nome,
        responsavel: data.responsavel || null,
        telefone: data.telefone || null,
        email: data.email || null,
        cnpj: cnpjDigitos,
      })
      .select("id")
      .single();
    if (error?.code === "23505") throw new Error(CNPJ_DUPLICADO);
    if (error || !org) throw new Error("Não foi possível criar a oficina.");

    const vencimento = data.data_vencimento || somarMeses(new Date(), 1);
    const { error: erroSub } = await ctx.supabase.from("subscriptions").insert({
      organization_id: org.id,
      plano: data.plano,
      status: data.status,
      valor_mensal: data.valor_mensal,
      data_vencimento: vencimento,
      proxima_cobranca: vencimento,
      teste_fim: data.teste_fim || null,
    });
    if (erroSub) throw new Error("Oficina criada, mas a assinatura falhou.");

    await registrar(ctx, adminEmail, {
      organization_id: org.id,
      acao: "criar",
      plano_novo: data.plano,
      status_novo: data.status,
      detalhes: `Oficina ${data.nome} cadastrada.`,
    });

    return { id: org.id as string };
  });

export const editarAssinante = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseEditarAssinatura)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    const adminEmail = await exigirAdminGeral(ctx);

    const { data: atual } = await ctx.supabase
      .from("subscriptions")
      .select("plano, status")
      .eq("organization_id", data.organization_id)
      .maybeSingle();

    const orgPatch: Record<string, unknown> = {};
    if (data.nome !== undefined) orgPatch["nome"] = data.nome;
    if (data.responsavel !== undefined) orgPatch["responsavel"] = data.responsavel || null;
    if (data.telefone !== undefined) orgPatch["telefone"] = data.telefone || null;
    if (data.email !== undefined) orgPatch["email"] = data.email || null;
    if (data.cnpj !== undefined) {
      const cnpjDigitos = normalizarCnpj(data.cnpj);
      if (cnpjDigitos) {
        const { data: existente } = await ctx.supabase
          .from("organizations")
          .select("id")
          .eq("cnpj_digitos", cnpjDigitos)
          .neq("id", data.organization_id)
          .maybeSingle();
        if (existente) throw new Error(CNPJ_DUPLICADO);
      }
      orgPatch["cnpj"] = cnpjDigitos;
    }
    if (Object.keys(orgPatch).length) {
      const { error } = await ctx.supabase
        .from("organizations")
        .update(orgPatch)
        .eq("id", data.organization_id);
      if (error?.code === "23505") throw new Error(CNPJ_DUPLICADO);
      if (error) throw new Error("Não foi possível salvar a oficina.");
    }

    const subPatch: Record<string, unknown> = {};
    if (data.plano !== undefined) subPatch["plano"] = data.plano;
    if (data.status !== undefined) subPatch["status"] = data.status;
    if (data.valor_mensal !== undefined) subPatch["valor_mensal"] = data.valor_mensal;
    if (data.data_vencimento !== undefined) subPatch["data_vencimento"] = data.data_vencimento;
    if (data.proxima_cobranca !== undefined) subPatch["proxima_cobranca"] = data.proxima_cobranca;
    if (data.teste_fim !== undefined) subPatch["teste_fim"] = data.teste_fim;
    if (data.observacoes !== undefined) subPatch["observacoes"] = data.observacoes || null;
    if (Object.keys(subPatch).length) {
      const { error } = await ctx.supabase
        .from("subscriptions")
        .update(subPatch)
        .eq("organization_id", data.organization_id);
      if (error) throw new Error("Não foi possível salvar a assinatura.");
    }

    await registrar(ctx, adminEmail, {
      organization_id: data.organization_id,
      acao: "editar",
      plano_anterior: atual?.plano ?? null,
      plano_novo: (data.plano ?? atual?.plano) as Plano,
      status_anterior: atual?.status ?? null,
      status_novo: (data.status ?? atual?.status) as StatusAssinatura,
      detalhes: "Assinatura atualizada manualmente.",
    });

    return { ok: true };
  });

export const acaoAssinatura = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseAcao)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    const adminEmail = await exigirAdminGeral(ctx);

    const { data: atual } = await ctx.supabase
      .from("subscriptions")
      .select("plano, status, data_vencimento")
      .eq("organization_id", data.organization_id)
      .maybeSingle();
    if (!atual) throw new Error("Assinatura não encontrada.");

    const patch: Record<string, unknown> = {};
    if (data.acao === "ativar") patch["status"] = "ativa";
    if (data.acao === "suspender") patch["status"] = "suspensa";
    if (data.acao === "cancelar") patch["status"] = "cancelada";
    if (data.acao === "renovar") {
      const base = atual.data_vencimento ? new Date(`${atual.data_vencimento}T12:00:00`) : new Date();
      const referencia = base.getTime() > Date.now() ? base : new Date();
      const novo = somarMeses(referencia, data.meses);
      patch["data_vencimento"] = novo;
      patch["proxima_cobranca"] = novo;
      patch["status"] = "ativa";
    }

    const { error } = await ctx.supabase
      .from("subscriptions")
      .update(patch)
      .eq("organization_id", data.organization_id);
    if (error) throw new Error("Não foi possível atualizar a assinatura.");

    await registrar(ctx, adminEmail, {
      organization_id: data.organization_id,
      acao: data.acao,
      plano_anterior: atual.plano,
      plano_novo: atual.plano,
      status_anterior: atual.status,
      status_novo: (patch["status"] as StatusAssinatura) ?? atual.status,
      detalhes:
        data.acao === "renovar"
          ? `Novo vencimento: ${patch["data_vencimento"]}`
          : null,
    });

    return { ok: true };
  });

/**
 * Arquiva (ou restaura) um assinante. Nada é apagado: a assinatura é cancelada,
 * os acessos são suspensos e a organização sai da listagem padrão.
 */
export const arquivarAssinante = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseArquivar)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    const adminEmail = await exigirAdminGeral(ctx);

    const { data: atual } = await ctx.supabase
      .from("subscriptions")
      .select("plano, status")
      .eq("organization_id", data.organization_id)
      .maybeSingle();

    const { error: erroOrg } = await ctx.supabase
      .from("organizations")
      .update({ arquivada_em: data.arquivar ? new Date().toISOString() : null })
      .eq("id", data.organization_id);
    if (erroOrg) throw new Error("Não foi possível arquivar o assinante.");

    if (data.arquivar) {
      await ctx.supabase
        .from("subscriptions")
        .update({ status: "cancelada" })
        .eq("organization_id", data.organization_id);
      await ctx.supabase
        .from("organization_members")
        .update({ ativo: false })
        .eq("organization_id", data.organization_id)
        .neq("role", "owner");
    }

    await registrar(ctx, adminEmail, {
      organization_id: data.organization_id,
      acao: data.arquivar ? "arquivar" : "restaurar",
      plano_anterior: atual?.plano ?? null,
      plano_novo: atual?.plano ?? null,
      status_anterior: atual?.status ?? null,
      status_novo: data.arquivar ? "cancelada" : (atual?.status ?? null),
      detalhes: data.arquivar
        ? "Assinante arquivado: acesso bloqueado, nenhum dado apagado."
        : "Assinante restaurado na listagem.",
    });

    return { ok: true };
  });

/** Registra um pagamento realmente recebido (base da receita do mês). */
export const registrarPagamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parsePagamento)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    const adminEmail = await exigirAdminGeral(ctx);

    const { data: atual } = await ctx.supabase
      .from("subscriptions")
      .select("plano, status")
      .eq("organization_id", data.organization_id)
      .maybeSingle();

    const competencia = `${data.data_pagamento.slice(0, 7)}-01`;
    const { error } = await ctx.supabase.from("assinatura_pagamentos").insert({
      organization_id: data.organization_id,
      valor: data.valor,
      data_pagamento: data.data_pagamento,
      competencia,
      plano: atual?.plano ?? null,
      forma: data.forma || null,
      observacao: data.observacao || null,
      registrado_por: ctx.userId,
    });
    if (error) throw new Error("Não foi possível registrar o pagamento.");

    await registrar(ctx, adminEmail, {
      organization_id: data.organization_id,
      acao: "pagamento",
      plano_anterior: atual?.plano ?? null,
      plano_novo: atual?.plano ?? null,
      status_anterior: atual?.status ?? null,
      status_novo: atual?.status ?? null,
      detalhes: `Pagamento de ${brl(data.valor)} em ${data.data_pagamento}.`,
    });

    return { ok: true };
  });

