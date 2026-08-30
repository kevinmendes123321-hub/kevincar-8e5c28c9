type NovoCadastroPush = {
  organizationId: string;
  responsavel: string;
  empresa: string;
};

export async function enviarPushNovoCadastro(dados: NovoCadastroPush) {
  const supabaseUrl = process.env["SUPABASE_URL"];
  if (!supabaseUrl) throw new Error("Supabase server URL is unavailable.");

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin as any;
  const { data: config, error: configError } = await admin
    .from("admin_push_settings")
    .select("internal_secret")
    .eq("id", true)
    .maybeSingle();

  if (configError || !config?.internal_secret) {
    throw new Error("Admin push internal secret is unavailable.");
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/admin-new-signup-push`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-push-secret": config.internal_secret,
    },
    body: JSON.stringify(dados),
  });

  if (!response.ok) {
    const texto = await response.text().catch(() => "");
    throw new Error(`Admin push failed (${response.status})${texto ? `: ${texto.slice(0, 300)}` : ""}`);
  }

  return response.json().catch(() => ({ ok: true }));
}
