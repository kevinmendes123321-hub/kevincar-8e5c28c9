import { createServerFn } from "@tanstack/react-start";

import { CNPJ_DUPLICADO, cnpjValido, normalizarCnpj, somenteDigitos } from "@/lib/cnpj";
import { CPF_DUPLICADO, CPF_INVALIDO, cpfValido, normalizarCpf } from "@/lib/cpf";
import {
  DIAS_TESTE,
  parseRegistro,
  parseRegistroOAuth,
  parseVerificarDocumento,
  parseVerificarEmail,
} from "@/lib/onboarding.server";

export const verificarDocumento = createServerFn({ method: "POST" })
  .inputValidator(parseVerificarDocumento)
  .handler(async ({ data }) => {
    const { consumirTentativa, RATE_LIMIT_MSG } = await import("@/lib/rate-limit.server");
    const permitido = await consumirTentativa(`${data.sessao}|${data.campo}`);
    if (!permitido) throw new Error(RATE_LIMIT_MSG);

    const digitos = somenteDigitos(data.valor);
    if (data.campo === "cnpj" && !cnpjValido(digitos)) return { disponivel: true as const };
    if (data.campo === "cpf" && !cpfValido(digitos)) return { disponivel: true as const };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const coluna = data.campo === "cnpj" ? "cnpj_digitos" : "cpf_digitos";
    const { data: existente } = await supabaseAdmin
      .from("organizations")
      .select("id")
      .eq(coluna, digitos)
      .maybeSingle();

    return { disponivel: !existente };
  });

export const verificarEmailNoAvanco = createServerFn({ method: "POST" })
  .inputValidator(parseVerificarEmail)
  .handler(async ({ data }) => {
    const { consumirTentativa, RATE_LIMIT_MSG } = await import("@/lib/rate-limit.server");
    const permitido = await consumirTentativa(`${data.sessao}|email`);

    if (!permitido) throw new Error(RATE_LIMIT_MSG);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existe, error } = await supabaseAdmin.rpc("email_ja_cadastrado", {
      _email: data.email,
    });
    if (error) return { disponivel: true as const };

    return { disponivel: existe !== true };
  });

type DadosEstrutura = {
  userId: string;
  email: string;
  nome?: string | null;
  empresa: string;
  telefone?: string | null;
  segmento: string;
  segmentoOutro?: string | null;
  cnpjDigitos?: string | null;
  cpfDigitos?: string | null;
  documentoTipo?: "cpf" | "cnpj" | null;
  cep?: string | null;
  endereco?: string | null;
  enderecoNumero?: string | null;
  enderecoComplemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  utm?: Record<string, string> | null;
  origem?: string;
};

async function criarEstruturaOficina(dados: DadosEstrutura) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const nomeResponsavel = dados.nome?.trim() || null;
  const cepLimpo = somenteDigitos(dados.cep) || null;
  const ufLimpa = (dados.uf ?? "").trim().toUpperCase().slice(0, 2) || null;
  const utmLimpo =
    dados.utm && Object.keys(dados.utm).length > 0
      ? Object.fromEntries(
          Object.entries(dados.utm)
            .filter(([, v]) => typeof v === "string" && v.length > 0)
            .slice(0, 20),
        )
      : null;

  const basePayload: Record<string, unknown> = {
    nome: dados.empresa,
    responsavel: nomeResponsavel,
    telefone: dados.telefone ?? null,
    email: dados.email,
    cnpj: dados.cnpjDigitos ?? null,
    cpf: dados.cpfDigitos ?? null,
    documento_tipo: dados.documentoTipo ?? null,
    tipo_negocio: dados.segmento,
    tipo_negocio_outro: dados.segmentoOutro ?? null,
    cep: cepLimpo,
    endereco: dados.endereco?.trim() || null,
    endereco_numero: dados.enderecoNumero?.trim() || null,
    endereco_complemento: dados.enderecoComplemento?.trim() || null,
    bairro: dados.bairro?.trim() || null,
    cidade: dados.cidade?.trim() || null,
    uf: ufLimpa,
    utm_tracking: utmLimpo,
  };

  const inserirOrg = async (payload: Record<string, unknown>) =>
    supabaseAdmin
      .from("organizations")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .insert(payload as any)
      .select("id")
      .single();

  let { data: org, error: erroOrg } = await inserirOrg(basePayload);

  let tentativas = 0;
  while (erroOrg?.code === "PGRST204" && tentativas < 6) {
    const coluna = /'([^']+)' column/.exec(erroOrg.message ?? "")?.[1];
    if (!coluna || !(coluna in basePayload)) break;
    console.warn(`[onboarding] coluna ausente no cache da API, ignorando: ${coluna}`);
    delete basePayload[coluna];
    tentativas += 1;
    ({ data: org, error: erroOrg } = await inserirOrg(basePayload));
  }

  if (erroOrg?.code === "23505") {
    throw new Error(dados.cpfDigitos ? CPF_DUPLICADO : CNPJ_DUPLICADO);
  }
  if (erroOrg || !org) {
    console.error("[onboarding] falha ao criar empresa:", {
      code: erroOrg?.code,
      message: erroOrg?.message,
      details: erroOrg?.details,
      hint: erroOrg?.hint,
    });
    throw new Error(
      `Falha ao criar a empresa.${erroOrg?.message ? ` (${erroOrg.message})` : ""}`,
    );
  }

  const { error: erroMembro } = await supabaseAdmin
    .from("organization_members")
    .insert({ organization_id: org.id, user_id: dados.userId, role: "owner", ativo: true });
  if (erroMembro) {
    console.error("[onboarding] falha ao vincular usuário:", erroMembro);
    throw new Error(`Falha ao vincular o usuário à empresa. (${erroMembro.message})`);
  }

  const fim = new Date();
  fim.setDate(fim.getDate() + DIAS_TESTE);
  const testeFim = fim.toISOString().slice(0, 10);

  const { error: erroSub } = await supabaseAdmin.from("subscriptions").insert({
    organization_id: org.id,
    plano: "premium",
    status: "teste",
    valor_mensal: 0,
    teste_fim: testeFim,
  });
  if (erroSub) throw new Error("Falha ao criar o período de teste.");

  await supabaseAdmin.from("subscription_history").insert({
    organization_id: org.id,
    acao: "criar",
    plano_novo: "premium",
    status_novo: "teste",
    detalhes: `${dados.origem ?? "Cadastro público"} com teste grátis de ${DIAS_TESTE} dias`,
    admin_user_id: dados.userId,
    admin_email: dados.email,
  });

  try {
    const { emailBoasVindas } = await import("@/lib/email/templates");
    const { enviarEmail } = await import("@/lib/email/resend.server");
    const conteudo = emailBoasVindas({
      nome: nomeResponsavel || dados.empresa,
      empresa: dados.empresa,
      diasTeste: DIAS_TESTE,
    });
    await enviarEmail({
      para: dados.email,
      assunto: conteudo.assunto,
      html: conteudo.html,
      texto: conteudo.texto,
    });
  } catch (e) {
    console.error("[email] boas-vindas não enviado:", e);
  }

  try {
    const { enviarPushNovoCadastro } = await import("@/lib/admin-notificacoes.server");
    await enviarPushNovoCadastro({
      organizationId: org.id,
      responsavel: nomeResponsavel || dados.empresa,
      empresa: dados.empresa,
    });
  } catch (e) {
    console.error("[push] notificação de novo cadastro não enviada:", e);
  }

  return { ok: true as const, organization_id: org.id, teste_fim: testeFim };
}

export const registrarOficina = createServerFn({ method: "POST" })
  .inputValidator(parseRegistro)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const tipo = data.documento_tipo ?? null;
    const cnpjDigitos = tipo === "cnpj" ? normalizarCnpj(data.cnpj) : null;
    const cpfDigitos = tipo === "cpf" ? normalizarCpf(data.cpf) : null;

    if (cnpjDigitos) {
      const { data: existente } = await supabaseAdmin
        .from("organizations")
        .select("id")
        .eq("cnpj_digitos", cnpjDigitos)
        .maybeSingle();
      if (existente) throw new Error(CNPJ_DUPLICADO);
    }

    if (cpfDigitos) {
      if (!cpfValido(cpfDigitos)) throw new Error(CPF_INVALIDO);
      const { data: existente } = await supabaseAdmin
        .from("organizations")
        .select("id")
        .eq("cpf_digitos", cpfDigitos)
        .maybeSingle();
      if (existente) throw new Error(CPF_DUPLICADO);
    }

    const nomeResponsavel = data.nome?.trim() || null;
    const { data: criado, error: erroUsuario } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.senha,
      email_confirm: true,
      user_metadata: nomeResponsavel
        ? { nome: nomeResponsavel, responsavel: nomeResponsavel }
        : {},
    });

    if (erroUsuario || !criado?.user) {
      const msg = String(erroUsuario?.message ?? "");
      if (msg.toLowerCase().includes("already")) {
        throw new Error(
          "Este e-mail já possui uma conta. Entre na sua conta ou use 'Esqueci minha senha'.",
        );
      }
      throw new Error("Não foi possível criar a conta. Tente novamente.");
    }

    const userId = criado.user.id;

    try {
      return await criarEstruturaOficina({
        userId,
        email: data.email,
        nome: nomeResponsavel,
        empresa: data.empresa,
        telefone: data.telefone ?? null,
        segmento: data.segmento,
        segmentoOutro: data.segmento_outro ?? null,
        cnpjDigitos,
        cpfDigitos,
        documentoTipo: tipo,
        cep: data.cep ?? null,
        endereco: data.endereco ?? null,
        enderecoNumero: data.endereco_numero ?? null,
        enderecoComplemento: data.endereco_complemento ?? null,
        bairro: data.bairro ?? null,
        cidade: data.cidade ?? null,
        uf: data.uf ?? null,
        utm: data.utm ?? null,
        origem: "Cadastro público",
      });
    } catch (e) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw e instanceof Error ? e : new Error("Não foi possível concluir o cadastro.");
    }
  });

export const registrarOficinaOAuth = createServerFn({ method: "POST" })
  .inputValidator(parseRegistroOAuth)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: autenticado, error: erroAuth } = await supabaseAdmin.auth.getUser(data.accessToken);
    const usuario = autenticado?.user;

    if (erroAuth || !usuario?.id || !usuario.email) {
      throw new Error("Sua sessão do Google expirou. Tente continuar com Google novamente.");
    }

    const { data: membroExistente } = await supabaseAdmin
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", usuario.id)
      .eq("ativo", true)
      .limit(1)
      .maybeSingle();

    if (membroExistente?.organization_id) {
      return {
        ok: true as const,
        organization_id: membroExistente.organization_id,
        teste_fim: null,
        ja_configurado: true as const,
      };
    }

    const metadata = (usuario.user_metadata ?? {}) as Record<string, unknown>;
    const nomeGoogle =
      (typeof metadata.full_name === "string" && metadata.full_name.trim()) ||
      (typeof metadata.name === "string" && metadata.name.trim()) ||
      null;

    return criarEstruturaOficina({
      userId: usuario.id,
      email: usuario.email,
      nome: nomeGoogle,
      empresa: data.empresa,
      segmento: data.segmento,
      segmentoOutro: data.segmento_outro ?? null,
      utm: data.utm ?? null,
      origem: "Cadastro Google",
    });
  });
