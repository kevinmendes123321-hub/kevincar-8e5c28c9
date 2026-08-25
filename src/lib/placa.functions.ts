import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  PROMPT_FOTO,
  campo,
  chamarIA,
  extrairJson,
  normalizarPlacaServidor,
  primeiroCampo,
  placaValida,
  promptConsulta,
  type DadosPlaca,
  type RespostaPlaca,
} from "@/lib/placa.server";
import { exigirRecurso } from "@/lib/plano.server";

export type { DadosPlaca } from "@/lib/placa.server";

export const lerPlaca = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { imagem: string }) => {
    if (typeof data?.imagem !== "string" || !data.imagem.startsWith("data:image/")) {
      throw new Error("Imagem inválida");
    }
    if (data.imagem.length > 8_000_000) throw new Error("Imagem muito grande (máx. ~6MB)");
    return data;
  })
  .handler(async ({ data, context }): Promise<RespostaPlaca> => {
    await exigirRecurso((context as any).supabase, "leitura_placa");
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { ok: false, erro: "IA não configurada" };

    const resposta = await chamarIA({
      apiKey,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: PROMPT_FOTO },
            { type: "image_url", image_url: { url: data.imagem } },
          ],
        },
      ],
    });
    if (resposta.erro) {
      return {
        ok: false,
        erro:
          resposta.erro === "tempo_esgotado"
            ? "A leitura demorou demais. Tente outra foto ou preencha manualmente."
            : resposta.erro,
      };
    }

    const parsed = extrairJson(resposta.conteudo ?? "");
    if (!parsed) return { ok: false, erro: "Não consegui identificar a placa na foto." };

    const placa = normalizarPlacaServidor(parsed["placa"]);
    if (!placa) return { ok: false, erro: "Não consegui identificar a placa na foto." };

    const dados: DadosPlaca = {
      placa,
      marca: campo(parsed["marca"]),
      modelo: campo(parsed["modelo"]),
      ano: campo(parsed["ano"]),
      cor: campo(parsed["cor"]),
      combustivel: campo(parsed["combustivel"]),
      categoria: campo(parsed["categoria"]),
      chassi: "",
      renavam: "",
      municipio: campo(parsed["municipio"]),
      uf: campo(parsed["uf"]).toUpperCase().slice(0, 2),
    };
    return { ok: true, dados };
  });

export const consultarPlaca = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { placa: string }) => {
    const placa = normalizarPlacaServidor(data?.placa);
    if (!placaValida(placa)) throw new Error("Placa inválida");
    return { placa };
  })
  .handler(async ({ data, context }): Promise<RespostaPlaca> => {
    await exigirRecurso((context as any).supabase, "leitura_placa");
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { ok: false, erro: "IA não configurada" };

    const resposta = await chamarIA({
      apiKey,
      buscarNaWeb: true,
      messages: [{ role: "user", content: promptConsulta(data.placa) }],
    });
    if (resposta.erro) {
      return {
        ok: false,
        erro:
          resposta.erro === "tempo_esgotado"
            ? "A consulta demorou demais. Preencha os dados manualmente."
            : resposta.erro,
      };
    }

    const parsed = extrairJson(resposta.conteudo ?? "");

    // Se a IA retornar algo que não é JSON ou se for um JSON vazio/nulo
    if (!parsed || Object.values(parsed).every((v) => !v || v === "")) {
      return { ok: false, erro: "Veículo não encontrado na base consultada" };
    }

    const modelo = [
      primeiroCampo(parsed, "modelo", "modelo_versao"),
      primeiroCampo(parsed, "versao"),
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

    const dados: DadosPlaca = {
      placa: data.placa,
      marca: primeiroCampo(parsed, "marca", "fabricante"),
      modelo,
      ano: primeiroCampo(parsed, "ano_modelo", "anoModelo", "ano", "ano_fabricacao", "anoFabricacao"),
      cor: primeiroCampo(parsed, "cor"),
      combustivel: primeiroCampo(parsed, "combustivel"),
      categoria: primeiroCampo(parsed, "categoria", "tipo"),
      chassi: "",
      renavam: "",
      municipio: campo(parsed["municipio"]),
      uf: campo(parsed["uf"]).toUpperCase().slice(0, 2),
    };

    const temAlgo = [dados.marca, dados.modelo, dados.ano, dados.cor, dados.combustivel, dados.categoria, dados.municipio, dados.uf].some(
      (v) => v && v.length > 0,
    );
    if (!temAlgo) return { ok: false, erro: "Veículo não encontrado na base consultada" };

    return { ok: true, dados };
  });
