# Alinhar a Vercel ao banco atual (um único ambiente)

## 1. Variáveis para colar na Vercel

Públicas (podem ficar no build do site):

```text
VITE_SUPABASE_URL=https://dmzlqikfqlclsrtgovok.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_9TmYek4YUeN2DiCJGkshSQ_nZn2NdiT
VITE_SUPABASE_ANON_KEY=sb_publishable_9TmYek4YUeN2DiCJGkshSQ_nZn2NdiT
VITE_SUPABASE_PROJECT_ID=dmzlqikfqlclsrtgovok
SUPABASE_URL=https://dmzlqikfqlclsrtgovok.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_9TmYek4YUeN2DiCJGkshSQ_nZn2NdiT
```

Também precisam existir na Vercel (mesmos valores já usados aqui):
`ASAAS_API_KEY`, `ASAAS_ENV`, `ASAAS_WEBHOOK_TOKEN`, `UTMIFY_API_TOKEN`,
`RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `TURNSTILE_SITE_KEY`.

**Sobre a `SUPABASE_SERVICE_ROLE_KEY`:** essa chave não fica acessível para leitura
no backend gerenciado — não consigo exibi-la e não existe um valor que eu possa
colar aqui. Sem ela, a Vercel não consegue rodar as partes privilegiadas
(webhook do Asaas, envio para a UTMify, criação de empresa no cadastro).
Duas saídas, escolha uma:

- **A (recomendada):** manter o site publicado pelo Lovable e apontar o domínio
  `gestorprø.com` para ele. Um só ambiente, sem chave para copiar, e o webhook
  do Asaas já aponta para esse endereço.
- **B:** continuar na Vercel usando um projeto de banco próprio, com chave de
  serviço que você mesmo controle. Nesse caso os dois ambientes continuam
  separados e o problema volta.

## 2. Depois de alinhar

1. Publicar aqui (o registro em `utmify_envios` passa a valer em produção).
2. Conferir que o webhook do Asaas aponta para o mesmo domínio final,
   com o token no header `asaas-access-token`.
3. Fazer um Pix de teste e **pagar de fato** — as cobranças de teste até agora
   estão `PENDING` no Asaas, então nunca houve evento de pagamento.
4. Eu consulto `utmify_envios` e mostro o status HTTP e a resposta exata da
   UTMify nos dois momentos (`waiting_payment` e `paid`).

## 3. Contas criadas no ambiente antigo

A conta usada no teste (joao mendes / primeplayy.ofcial@gmail.com) e as
cobranças ligadas a ela existem só no banco anterior. Depois do alinhamento,
essas cobranças continuarão sem empresa correspondente aqui — o webhook já as
classifica como `empresa_do_banco_antigo` e as ignora sem gerar ruído. Se
alguma dessas vendas precisar aparecer na UTMify, uso o reenvio manual
informando o id da cobrança, desde que a empresa exista neste banco.
