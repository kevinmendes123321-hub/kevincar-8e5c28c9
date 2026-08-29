/**
 * Identidade da plataforma (Gestor Pro).
 *
 * Isto é a marca do SISTEMA, nunca o nome comercial da organização/cliente.
 * Dados da oficina (nome, logo, telefone, endereço) continuam vindo do banco.
 */

export const MARCA = {
  nome: "Gestor Pro",
  slogan: "Seu negócio mais organizado, simples e lucrativo.",
  descricaoCurta: "Sistema de gestão de serviços: clientes, itens, ordens de serviço e financeiro.",
  /** prefixo das chaves de localStorage */
  storagePrefix: "gestorpro:",
  /** prefixo dos caches do PWA */
  cachePrefix: "gestorpro-",
  /**
   * Domínio público oficial. ÚNICO lugar a alterar quando o domínio
   * definitivo do Gestor Pro for configurado (sem barra no final).
   */
  siteUrl: "https://www.meugestorpro.com",
  /**
   * WhatsApp oficial de SUPORTE DA PLATAFORMA (somente dígitos, com DDI).
   * Nunca usar o telefone de uma organização cliente.
   * Valor temporário até o número oficial ser definido.
   */
  whatsappSuporte: "5500000000000",
} as const;

/** Link de WhatsApp do suporte da plataforma, com mensagem pronta. */
export const linkSuporte = (mensagem = `Olá! Preciso de ajuda com o ${MARCA.nome}.`) =>
  `https://wa.me/${MARCA.whatsappSuporte}?text=${encodeURIComponent(mensagem)}`;

/** URL absoluta do site público a partir de um caminho. */
export const urlSite = (caminho = "/") =>
  `${MARCA.siteUrl}${caminho === "/" ? "" : caminho.startsWith("/") ? caminho : `/${caminho}`}`;


/** prefixos antigos, mantidos apenas para migração/limpeza segura */
export const PREFIXOS_ANTIGOS = {
  storage: "kevincar:",
  cache: "kevincar-",
} as const;

export const chaveStorage = (nome: string) => `${MARCA.storagePrefix}${nome}`;
export const chaveStorageAntiga = (nome: string) => `${PREFIXOS_ANTIGOS.storage}${nome}`;

/**
 * Lê uma preferência já migrando a chave antiga (kevincar:) para a nova, sem perder o valor.
 */
export function lerPreferencia(nome: string): string | null {
  if (typeof localStorage === "undefined") return null;
  const nova = chaveStorage(nome);
  const atual = localStorage.getItem(nova);
  if (atual !== null) return atual;
  const antiga = localStorage.getItem(chaveStorageAntiga(nome));
  if (antiga !== null) {
    try {
      localStorage.setItem(nova, antiga);
      localStorage.removeItem(chaveStorageAntiga(nome));
    } catch {
      /* storage cheio/bloqueado: mantém o valor antigo */
    }
    return antiga;
  }
  return null;
}

export function gravarPreferencia(nome: string, valor: string) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(chaveStorage(nome), valor);
    localStorage.removeItem(chaveStorageAntiga(nome));
  } catch {
    /* ignora */
  }
}

export function removerPreferencia(nome: string) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(chaveStorage(nome));
    localStorage.removeItem(chaveStorageAntiga(nome));
  } catch {
    /* ignora */
  }
}
