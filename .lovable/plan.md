# Utmify após a migração — diagnóstico e correção

## Como o envio funciona hoje (verificado no código)

Não existe Edge Function nem trigger de banco para a Utmify. Tudo é chamada direta do servidor do site (Vercel):

- `src/lib/utmify.server.ts` — único ponto de envio. Faz `POST https://api.utmify.com.br/api-credentials/orders` com o header `x-api-token`, lendo `process.env["UTMIFY_API_TOKEN"]`.
- Disparo 1 (pedido gerado, `waiting_payment`): `src/lib/assinatura-asaas.functions.ts` ao criar Pix/assinatura no cartão.
- Disparo 2 (pedido pago/estornado): `src/lib/asaas-webhook.server.ts`, acionado pela rota `src/routes/api/public/asaas-webhook.ts` (webhook do Asaas, não da Utmify).
- O pixel do navegador (`src/components/utmify-pixel.tsx`) usa o ID público `6a8cd66293e799225eb04ca7` e não depende de segredo.

Cada envio grava uma linha em `public.utmify_envios`, e os dados do cliente/UTMs vêm de `public.organizations` (`utm_tracking`, `email`, `telefone`, `cpf_digitos`, `cnpj_digitos`) via chave service_role.

## Causas prováveis da parada após a migração (a confirmar na etapa 1)

1. A tabela `utmify_envios` e/ou a coluna `organizations.utm_tracking` não existirem no Supabase novo → o registro/leitura falha.
2. `SUPABASE_SERVICE_ROLE_KEY` na Vercel ainda ser a do projeto antigo → `supabaseAdmin` não lê a empresa nem grava o envio.
3. `UTMIFY_API_TOKEN` não estar definido no ambiente de produção da Vercel.

## Etapas

### 1. Diagnóstico (somente leitura)
- Conferir no Supabase novo: existe `public.utmify_envios`? Existe `organizations.utm_tracking`? Últimas linhas de `utmify_envios` (status HTTP e coluna `erro`).
- Ler os logs do servidor de produção procurando `[utmify]` para ver se aparece `token_ausente`, `resposta ERRO 401` ou falha de rede.
- Confirmar quais variáveis existem hoje no ambiente de produção.

### 2. Correção conforme o achado
- Se faltar estrutura: script SQL idempotente para criar `utmify_envios` (com GRANTs e RLS restrita ao service_role/super-admin) e `ALTER TABLE organizations ADD COLUMN IF NOT EXISTS utm_tracking jsonb`.
- Se faltar chave: lista exata das variáveis a definir na Vercel (Production e Preview) e redeploy sem cache.
- Nenhuma mudança de lógica de cobrança, preço, assinatura ou RLS operacional.

### 3. Validação
- Reenviar um pedido pela ferramenta interna (`reenviarPedidoUtmify`, só super-admin) e ler a resposta HTTP real da Utmify gravada em `utmify_envios`.
- Confirmar no painel da Utmify que o pedido apareceu.

## Variáveis de ambiente (todas na Vercel, não no Supabase)

Como não há Edge Function, nada disso vai em "Edge Function Secrets".

| Variável | Onde | Observação |
|---|---|---|
| `UTMIFY_API_TOKEN` | Vercel (server) | Token da API de credenciais da Utmify |
| `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` | Vercel (server) | Projeto novo |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel (server) | Projeto novo — obrigatório para gravar o envio |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` | Vercel (build) | Projeto novo |
| `VITE_UTMIFY_PIXEL_ID` | opcional | Já existe valor padrão no código |

Não existe `UTMIFY_API_KEY` nem `UTMIFY_URL` no projeto; o nome correto é `UTMIFY_API_TOKEN` e a URL é fixa no código.

## Webhook

A Utmify aqui é destino (recebe os pedidos), não origem — não há webhook da Utmify a cadastrar. O webhook que precisa estar correto é o do Asaas:

```text
https://www.meugestorpro.com/api/public/asaas-webhook
```

com o mesmo token de `ASAAS_WEBHOOK_TOKEN` configurado na Vercel. Se esse webhook estiver apontando para o domínio antigo, os pedidos nunca mudam de "aguardando pagamento" para "pago" na Utmify.
