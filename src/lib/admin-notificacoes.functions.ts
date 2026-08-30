import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: any; userId: string };

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(4096),
  keys: z.object({ p256dh: z.string().min(1).max(1024), auth: z.string().min(1).max(1024) }),
});

async function exigirSuperAdmin(ctx: Ctx) {
  const { data, error } = await ctx.supabase.rpc("is_super_admin", { _user_id: ctx.userId });
  if (error || !data) throw new Error("Acesso restrito ao administrador geral.");
}

export const obterChavePublicaPushAdmin = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const ctx = context as unknown as Ctx;
  await exigirSuperAdmin(ctx);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin as any;
  const { data, error } = await admin.from("admin_push_settings").select("vapid_public").eq("id", true).maybeSingle();
  if (error || !data?.vapid_public) throw new Error("As notificações ainda não foram configuradas.");
  return { publicKey: data.vapid_public as string };
});

export const registrarPushAdmin = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input) => subscriptionSchema.parse(input)).handler(async ({ data, context }) => {
  const ctx = context as unknown as Ctx;
  await exigirSuperAdmin(ctx);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin as any;
  const { error } = await admin.from("admin_push_subscriptions").upsert({ user_id: ctx.userId, endpoint: data.endpoint, p256dh: data.keys.p256dh, auth: data.keys.auth, updated_at: new Date().toISOString() }, { onConflict: "endpoint" });
  if (error) throw new Error("Não foi possível ativar as notificações neste aparelho.");
  return { ok: true as const };
});

export const testarPushAdmin = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const ctx = context as unknown as Ctx;
  await exigirSuperAdmin(ctx);
  const { enviarPushNovoCadastro } = await import("@/lib/admin-notificacoes.server");
  const resultado: any = await enviarPushNovoCadastro({ organizationId: "", responsavel: "Teste Gestor Pro", empresa: "Notificação de teste" });
  if (!resultado?.sent) throw new Error("Nenhuma notificação foi entregue pelo servidor.");
  return { ok: true as const, sent: Number(resultado.sent) };
});

export const removerPushAdmin = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input) => z.object({ endpoint: z.string().url().max(4096) }).parse(input)).handler(async ({ data, context }) => {
  const ctx = context as unknown as Ctx;
  await exigirSuperAdmin(ctx);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin as any;
  await admin.from("admin_push_subscriptions").delete().eq("user_id", ctx.userId).eq("endpoint", data.endpoint);
  return { ok: true as const };
});
