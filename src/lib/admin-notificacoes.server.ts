type NovoCadastroPush = {
  organizationId: string;
  responsavel: string;
  empresa: string;
};

export async function enviarPushNovoCadastro(dados: NovoCadastroPush) {
  const supabaseUrl = process.env["SUPABASE_URL"];
  const serviceRole = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!supabaseUrl || !serviceRole) throw new Error("Supabase server credentials are unavailable.");

  const response = await fetch(`${supabaseUrl}/functions/v1/admin-new-signup-push`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-push-secret": serviceRole,
    },
    body: JSON.stringify(dados),
  });

  if (!response.ok) {
    const texto = await response.text().catch(() => "");
    throw new Error(`Admin push failed (${response.status})${texto ? `: ${texto.slice(0, 300)}` : ""}`);
  }

  return response.json().catch(() => ({ ok: true }));
}
