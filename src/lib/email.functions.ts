import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const parseOS = (input: unknown) =>
  z
    .object({
      lancamento_id: z.string().uuid(),
      tipo: z.enum(["criada", "concluida"]),
      base_url: z.string().trim().url().max(300).optional(),
    })
    .parse(input);

const parseAgenda = (input: unknown) =>
  z
    .object({
      agendamento_id: z.string().uuid(),
      base_url: z.string().trim().url().max(300).optional(),
    })
    .parse(input);

/** E-mail de OS registrada/concluída para o cliente vinculado. */
export const enviarEmailOS = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseOS)
  .handler(async ({ data, context }) => {
    const { data: os, error } = await context.supabase
      .from("lancamentos")
      .select(
        "id, numero, descricao, servico, placa, veiculo, valor, desconto, token_publico, link_ativo, organization_id, cliente_id",
      )
      .eq("id", data.lancamento_id)
      .maybeSingle();
    if (error) throw error;
    if (!os) return { enviado: false, motivo: "os_nao_encontrada" as const };
    if (!os.cliente_id) return { enviado: false, motivo: "sem_cliente" as const };

    const [{ data: cliente }, { data: org }] = await Promise.all([
      context.supabase.from("clientes").select("nome, email").eq("id", os.cliente_id).maybeSingle(),
      context.supabase.from("organizations").select("nome, email").eq("id", os.organization_id).maybeSingle(),
    ]);

    const destino = cliente?.email?.trim();
    if (!destino) return { enviado: false, motivo: "cliente_sem_email" as const };

    const { emailOS } = await import("@/lib/email/templates");
    const { enviarEmail } = await import("@/lib/email/resend.server");

    const link =
      os.link_ativo && os.token_publico && data.base_url
        ? `${data.base_url.replace(/\/+$/, "")}/acompanhar/${os.token_publico}`
        : null;

    const conteudo = emailOS(data.tipo, {
      empresa: org?.nome ?? "Gestor Pro",
      cliente: cliente?.nome ?? null,
      numero: os.numero,
      item: os.veiculo ?? null,
      placa: os.placa ?? null,
      servico: os.servico ?? os.descricao ?? null,
      total: Number(os.valor ?? 0) - Number(os.desconto ?? 0),
      link,
    });

    const r = await enviarEmail({
      para: destino,
      assunto: conteudo.assunto,
      html: conteudo.html,
      texto: conteudo.texto,
      responderPara: org?.email ?? null,
    });
    return { enviado: r.enviado, motivo: r.erro ?? null };
  });

/** Lembrete de horário por e-mail para o cliente do agendamento. */
export const enviarEmailAgenda = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseAgenda)
  .handler(async ({ data, context }) => {
    const { data: ag, error } = await context.supabase
      .from("agendamentos")
      .select("id, titulo, inicio, token_publico, organization_id, cliente_id, veiculo_id")
      .eq("id", data.agendamento_id)
      .maybeSingle();
    if (error) throw error;
    if (!ag) return { enviado: false, motivo: "agendamento_nao_encontrado" as const };
    if (!ag.cliente_id) return { enviado: false, motivo: "sem_cliente" as const };

    const [{ data: cliente }, { data: org }] = await Promise.all([
      context.supabase.from("clientes").select("nome, email").eq("id", ag.cliente_id).maybeSingle(),
      context.supabase
        .from("organizations")
        .select("nome, email, endereco, endereco_numero, bairro, cidade, uf")
        .eq("id", ag.organization_id)
        .maybeSingle(),
    ]);

    const destino = cliente?.email?.trim();
    if (!destino) return { enviado: false, motivo: "cliente_sem_email" as const };

    const { emailLembreteAgenda } = await import("@/lib/email/templates");
    const { enviarEmail } = await import("@/lib/email/resend.server");

    const endereco = org
      ? [
          [org.endereco, org.endereco_numero].filter(Boolean).join(", "),
          org.bairro,
          [org.cidade, org.uf].filter(Boolean).join(" - "),
        ]
          .filter((p) => p && String(p).trim())
          .join(" · ")
      : null;

    const conteudo = emailLembreteAgenda({
      empresa: org?.nome ?? "Gestor Pro",
      cliente: cliente?.nome ?? null,
      titulo: ag.titulo ?? "Atendimento",
      inicio: ag.inicio,
      endereco: endereco || null,
      link:
        ag.token_publico && data.base_url
          ? `${data.base_url.replace(/\/+$/, "")}/agendamento/${ag.token_publico}`
          : null,
    });

    const r = await enviarEmail({
      para: destino,
      assunto: conteudo.assunto,
      html: conteudo.html,
      texto: conteudo.texto,
      responderPara: org?.email ?? null,
    });
    return { enviado: r.enviado, motivo: r.erro ?? null };
  });
