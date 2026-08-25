export type DadosPlaca = {
  placa: string;
  marca: string;
  modelo: string;
  ano: string;
  cor: string;
  combustivel: string;
  categoria: string;
  chassi: string;
  renavam: string;
  municipio: string;
  uf: string;
};

export type RespostaPlaca = { ok: boolean; erro?: string; dados?: DadosPlaca };

export const PROMPT_FOTO = `Você é um leitor de placas de veículos brasileiros (padrão Mercosul ABC1D23 e padrão antigo ABC-1234).
Analise a imagem e responda APENAS com um JSON válido, sem markdown, no formato:
{"placa":"","marca":"","modelo":"","ano":"","cor":"","combustivel":"","categoria":"","chassi":"","renavam":"","municipio":"","uf":""}
Regras:
- "placa": somente letras e números em maiúsculo, sem hífen. Se não conseguir ler, use "".
- Preencha marca, modelo, cor e categoria a partir do que for visível na foto do veículo (deixe "" se não der para saber).
- Nunca invente chassi ou renavam: use "" para eles.
- "ano" somente se puder ser confirmado com segurança pela imagem; na dúvida use "".
- combustivel, municipio e uf só se estiverem visíveis; caso contrário "".`;

export function promptConsulta(placa: string) {
  return `Pesquise na internet informações públicas sobre o veículo brasileiro de placa "${placa}" (formato antigo ABC1234 ou Mercosul ABC1D23).
Use as fontes públicas de consulta veicular disponíveis. Responda APENAS com um JSON válido, sem markdown, no formato:
{"marca":"","modelo":"","versao":"","ano_fabricacao":"","ano_modelo":"","ano":"","cor":"","combustivel":"","categoria":"","municipio":"","uf":""}
Regras absolutamente obrigatórias:
- Preencha um campo SOMENTE se a informação estiver confirmada por uma fonte encontrada na pesquisa.
- NUNCA deduza, estime ou invente qualquer dado. Em caso de qualquer dúvida, use "".
- Se não encontrar nada confiável sobre essa placa, responda com todos os campos como "".
- Não inclua explicações, apenas o JSON.`;
}

export function extrairJson(conteudo: string): Record<string, unknown> | null {
  const bruto = conteudo.replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(bruto) as Record<string, unknown>;
  } catch {
    const match = bruto.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

export const campo = (v: unknown) =>
  typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";

/** Primeiro valor preenchido entre várias chaves possíveis do JSON da IA. */
export function primeiroCampo(obj: Record<string, unknown>, ...chaves: string[]) {
  for (const k of chaves) {
    const v = campo(obj[k]);
    if (v) return v;
  }
  return "";
}

export function normalizarPlacaServidor(v: unknown) {
  return String(v ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 7);
}

export function placaValida(placa: string) {
  return /^[A-Z]{3}[0-9][0-9A-Z][0-9]{2}$/.test(placa);
}

type OpcoesIA = {
  apiKey: string;
  messages: unknown[];
  buscarNaWeb?: boolean;
  /** Tempo máximo da consulta em ms (padrão 15s). */
  timeoutMs?: number;
};

export async function chamarIA({ apiKey, messages, buscarNaWeb, timeoutMs = 15_000 }: OpcoesIA) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.0-flash-exp",
        messages,
        ...(buscarNaWeb ? { tools: [{ googleSearch: {} }] } : {}),
      }),
    });
  } catch (e) {
    console.error("Falha ao consultar o serviço de IA:", e);
    return { erro: "tempo_esgotado" };
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 429) return { erro: "Muitas consultas seguidas. Tente de novo em instantes." };
  if (res.status === 402) return { erro: "Créditos de IA esgotados. Adicione créditos para continuar." };
  if (!res.ok) {
    const text = await res.text();
    console.error("Erro no gateway de IA:", res.status, text);
    if (res.status === 401 || res.status === 403) return { erro: "Chave da API ausente ou inválida" };
    return { erro: "Serviço de consulta indisponível" };
  }

  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return { conteudo: json.choices?.[0]?.message?.content ?? "" };
}
