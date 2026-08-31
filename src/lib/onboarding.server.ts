import { z } from "zod";

import { CNPJ_INVALIDO, cnpjValido, somenteDigitos } from "@/lib/cnpj";
import { CPF_INVALIDO, cpfValido } from "@/lib/cpf";

export const SEGMENTOS = [
  { value: "mecanica", label: "Mecânica de carros" },
  { value: "autoeletrica", label: "Autoelétrica" },
  { value: "moto", label: "Oficina de motos" },
  { value: "bicicletaria", label: "Bicicletaria" },
  { value: "caminhoes", label: "Caminhões / Diesel" },
  { value: "funilaria", label: "Funilaria e pintura" },
  { value: "centro", label: "Centro automotivo" },
  { value: "ar", label: "Ar-condicionado automotivo" },
  { value: "outro", label: "Outro" },
] as const;

export const DIAS_TESTE = 3;

const senhaCadastroSchema = z
  .string()
  .min(6, "A senha deve ter no mínimo 6 caracteres")
  .max(72, "A senha pode ter no máximo 72 caracteres");

export const registroSchema = z.object({
  // Nome/telefone deixaram de ser obrigatórios no primeiro cadastro.
  // Eles continuam no modelo para compatibilidade e podem ser preenchidos depois.
  nome: z.string().trim().max(120).nullish(),
  email: z.string().trim().email("E-mail inválido").max(255),
  senha: senhaCadastroSchema,
  empresa: z.string().trim().min(2, "Informe o nome da empresa"),
  documento_tipo: z.enum(["cpf", "cnpj"]).nullish(),
  cnpj: z.string().trim().max(30).nullish(),
  cpf: z.string().trim().max(20).nullish(),
  telefone: z
    .string()
    .trim()
    .max(30)
    .nullish()
    .transform((v) => {
      const d = somenteDigitos(v);
      return d ? d.slice(0, 11) : null;
    })
    .refine((v) => !v || v.length === 10 || v.length === 11, "Informe um telefone válido com DDD."),
  segmento: z.string().trim().min(1, "Selecione o segmento"),
  segmento_outro: z.string().trim().max(80).nullish(),
  // Dados de cobrança: opcionais no cadastro, pedidos só na assinatura.
  cep: z.string().trim().max(9).nullish(),
  endereco: z.string().trim().max(120).nullish(),
  endereco_numero: z.string().trim().max(20).nullish(),
  endereco_complemento: z.string().trim().max(50).nullish(),
  bairro: z.string().trim().max(80).nullish(),
  cidade: z.string().trim().max(80).nullish(),
  uf: z.string().trim().max(2).nullish(),
  utm: z.record(z.string(), z.string().max(200)).nullish(),

}).refine((data) => {
  if (data.documento_tipo === "cnpj") {
    const d = somenteDigitos(data.cnpj);
    return cnpjValido(d);
  }
  return true;
}, {
  message: CNPJ_INVALIDO,
  path: ["cnpj"],
}).refine((data) => {
  if (data.documento_tipo === "cpf") {
    const d = somenteDigitos(data.cpf);
    return cpfValido(d);
  }
  return true;
}, {
  message: CPF_INVALIDO,
  path: ["cpf"],
});

export type RegistroOficina = z.infer<typeof registroSchema>;

export const parseRegistro = (d: unknown) => registroSchema.parse(d);

export const registroOAuthSchema = z.object({
  accessToken: z.string().min(20),
  empresa: z.string().trim().min(2, "Informe o nome da empresa"),
  segmento: z.string().trim().min(1, "Selecione o segmento"),
  segmento_outro: z.string().trim().max(80).nullish(),
  utm: z.record(z.string(), z.string().max(200)).nullish(),
});

export const parseRegistroOAuth = (d: unknown) => registroOAuthSchema.parse(d);

export const verificarDocumentoSchema = z.object({
  campo: z.enum(["cnpj", "cpf"]),
  valor: z.string().trim().max(30),
  sessao: z.string().trim().min(8).max(80),
});

export const parseVerificarDocumento = (d: unknown) => verificarDocumentoSchema.parse(d);

export const verificarEmailSchema = z.object({
  email: z.string().trim().email("E-mail inválido").max(255),
  sessao: z.string().trim().min(8).max(80),
});

export const parseVerificarEmail = (d: unknown) => verificarEmailSchema.parse(d);
