import { createServerFn } from "@tanstack/react-start";

import { CNPJ_DUPLICADO, cnpjValido, normalizarCnpj, somenteDigitos } from "@/lib/cnpj";
import { CPF_DUPLICADO, CPF_INVALIDO, cpfValido, normalizarCpf } from "@/lib/cpf";
import {
  DIAS_TESTE,
  parseRegistro,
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

    const { data: criado, error: erroUsuario } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.senha,
      email_confirm: true,
      user_metadata: {
        nome: data.nome,
        responsavel: data.nome,
      },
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
      const cepLimpo = somenteDigitos(data.cep) || null;
      const ufLimpa = (data.uf ?? "").trim().toUpperCase().slice(0, 2) || null;
      const utmLimpo =
        data.utm && Object.keys(data.utm).length > 0
          ? Object.fromEntries(
              Object.entries(data.utm)
                .filter(([, v]) => typeof v === "string" && v.length > 0)
                .slice(0, 20),
            )
          : null;

      const basePayload: Record<string, unknown> = {
        nome: data.empresa,
        responsavel: data.nome,
        telefone: data.telefone ?? null,
        email: data.email,
        cnpj: cnpjDigitos,
        cpf: cpfDigitos,
        documento_tipo: tipo,
        tipo_negocio: data.segmento,
        tipo_negocio_outro: data.segmento_outro ?? null,
        cep: cepLimpo,
        endereco: data.endereco?.trim() || null,
        endereco_numero: data.endereco_numero?.trim() || null,
        endereco_complemento: data.endereco_complemento?.trim() || null,
        bairro: data.bairro?.trim() || null,
        cidade: data.cidade?.trim() || null,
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

      // Coluna ainda não visível no cache da API (PGRST204): remove o campo e tenta de novo.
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
        throw new Error(cpfDigitos ? CPF_DUPLICADO : CNPJ_DUPLICADO);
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
        .insert({ organization_id: org.id, user_id: userId, role: "owner", ativo: true });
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
        detalhes: `Cadastro público com teste grátis de ${DIAS_TESTE} dias`,
        admin_user_id: userId,
        admin_email: data.email,
      });

      try {
        const { emailBoasVindas } = await import("@/lib/email/templates");
        const { enviarEmail } = await import("@/lib/email/resend.server");
        const conteudo = emailBoasVindas({
          nome: data.nome,
          empresa: data.empresa,
          diasTeste: DIAS_TESTE,
        });
        await enviarEmail({
          para: data.email,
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
          responsavel: data.nome,
          empresa: data.empresa,
        });
      } catch (e) {
        console.error("[push] notificação de novo cadastro não enviada:", e);
      }

      return { ok: true as const, organization_id: org.id, teste_fim: testeFim };
    } catch (e) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw e instanceof Error ? e : new Error("Não foi possível concluir o cadastro.");
    }
  });