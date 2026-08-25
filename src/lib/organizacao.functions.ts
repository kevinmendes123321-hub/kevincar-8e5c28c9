import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { telefoneValido } from "@/lib/telefone";

type Ctx = { supabase: any; userId: string };

function parseDadosOficina(entrada: unknown) {
  const e = (entrada as { dados?: Record<string, unknown> } | null)?.dados ?? {};
  const texto = (k: string, max = 120) =>
    String((e as Record<string, unknown>)[k] ?? "").trim().slice(0, max);

  const nome = texto("nome", 120);
  const responsavel = texto("responsavel", 120);
  const email = texto("email", 120).toLowerCase();
  const telefoneDigitos = texto("telefone", 20).replace(/\D/g, "").slice(0, 11);

  if (!nome) throw new Error("O nome da oficina é obrigatório.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("E-mail comercial inválido.");
  }
  if (telefoneDigitos && !telefoneValido(telefoneDigitos)) {
    throw new Error("Telefone comercial inválido.");
  }

  const segmento = texto("segmento", 60);
  const segmentoOutro = texto("segmento_outro", 60);

  return {
    nome,
    responsavel: responsavel || null,
    email: email || null,
    telefone: telefoneDigitos || null,
    segmento: segmento || null,
    segmento_outro: segmento === "outro" ? segmentoOutro || null : null,
  };
}


/**
 * Atualiza os dados básicos da oficina (nome, responsável, telefone e e-mail).
 * A organização é sempre resolvida pela sessão do usuário logado.
 */
export const atualizarDadosOficina = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseDadosOficina)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;

    const { data: orgId, error: errOrg } = await ctx.supabase.rpc("current_org_id");
    if (errOrg || !orgId) throw new Error("Oficina não encontrada.");

    const patch: Record<string, unknown> = {
      nome: data.nome,
      responsavel: data.responsavel,
      email: data.email,
      telefone: data.telefone,
    };
    if (data.segmento) {
      patch['tipo_negocio'] = data.segmento;
      patch['tipo_negocio_outro'] = data.segmento_outro;
    }

    const { error } = await ctx.supabase
      .from("organizations")
      .update(patch)
      .eq("id", orgId);


    if (error) {
      console.error("[organizacao] falha ao atualizar dados da oficina", {
        organization_id: orgId,
        code: (error as any).code,
        message: error.message,
      });
      throw new Error(error.message);
    }

    return { ok: true };
  });
