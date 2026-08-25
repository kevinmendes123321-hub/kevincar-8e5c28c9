import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: any; userId: string };

function parseCobranca(entrada: unknown): { cobrancaId: string } {
  const id = (entrada as { cobrancaId?: unknown } | null)?.cobrancaId;
  if (typeof id !== "string" || !id.trim()) throw new Error("Informe o id da cobrança.");
  return { cobrancaId: id.trim() };
}

/** Reenvia um pedido para a Utmify. Somente super administrador. */
export const reenviarPedidoUtmify = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(parseCobranca)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    const { data: superAdmin } = await ctx.supabase.rpc("is_super_admin", {
      _user_id: ctx.userId,
    });
    if (!superAdmin) throw new Error("Sem permissão.");

    const { reenviarCobrancaUtmify } = await import("@/lib/utmify-reenvio.server");
    return await reenviarCobrancaUtmify(data.cobrancaId);
  });

/** Últimos envios registrados para a Utmify. Somente super administrador. */
export const listarEnviosUtmify = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as unknown as Ctx;
    const { data: superAdmin } = await ctx.supabase.rpc("is_super_admin", {
      _user_id: ctx.userId,
    });
    if (!superAdmin) throw new Error("Sem permissão.");

    const { data } = await ctx.supabase
      .from("utmify_envios")
      .select("id, order_id, status, payment_method, valor, origem, http_status, resposta, erro, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    return data ?? [];
  });
