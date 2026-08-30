import { createServerFn } from "@tanstack/react-start";

export const dispararPushTesteTemporario = createServerFn({ method: "GET" }).handler(async () => {
  const { enviarPushNovoCadastro } = await import("@/lib/admin-notificacoes.server");
  return enviarPushNovoCadastro({
    organizationId: "",
    responsavel: "Gestor Pro",
    empresa: "Teste de notificação",
  });
});
