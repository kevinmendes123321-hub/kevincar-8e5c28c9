/**
 * Traduz erros de autenticação em mensagens úteis.
 *
 * Antes, qualquer falha virava "E-mail ou senha inválidos", o que escondia
 * problemas de configuração (chave pública/URL erradas no ambiente publicado)
 * e fazia um erro de deploy parecer erro de senha.
 *
 * Nenhuma chave, token ou detalhe sensível é exposto ao usuário.
 */
export type ErroAuth = { mensagem: string; configuracao: boolean };

const CREDENCIAL_INVALIDA = "E-mail ou senha inválidos.";
const CONFIGURACAO =
  "Não foi possível conectar ao servidor deste endereço. A publicação do site está com a configuração de acesso desatualizada. Tente novamente pelo endereço principal ou avise o suporte.";

export function interpretarErroAuth(erro: unknown): ErroAuth {
  const bruto = erro as { message?: string; status?: number; code?: string } | null;
  const mensagem = (bruto?.message ?? "").toLowerCase();
  const codigo = (bruto?.code ?? "").toLowerCase();
  const status = bruto?.status;

  // Chave publicável/URL do backend incorretas no build publicado.
  const chaveInvalida =
    mensagem.includes("invalid api key") ||
    mensagem.includes("no api key") ||
    mensagem.includes("api key") ||
    mensagem.includes("missing supabase environment") ||
    mensagem.includes("expected 3 parts in jwt") ||
    codigo === "invalid_api_key";

  if (chaveInvalida) return { mensagem: CONFIGURACAO, configuracao: true };

  // Falha de rede/CORS: também não é senha errada.
  if (mensagem.includes("failed to fetch") || mensagem.includes("networkerror")) {
    return {
      mensagem: "Sem conexão com o servidor. Verifique sua internet e tente novamente.",
      configuracao: true,
    };
  }

  if (status === 429 || codigo === "over_request_rate_limit") {
    return { mensagem: "Muitas tentativas. Aguarde alguns instantes e tente de novo.", configuracao: false };
  }

  if (mensagem.includes("email not confirmed") || codigo === "email_not_confirmed") {
    return { mensagem: "Confirme seu e-mail antes de entrar.", configuracao: false };
  }

  if (mensagem.includes("captcha")) {
    return { mensagem: "Falha na verificação de segurança. Recarregue a página e tente novamente.", configuracao: false };
  }

  return { mensagem: CREDENCIAL_INVALIDA, configuracao: false };
}
