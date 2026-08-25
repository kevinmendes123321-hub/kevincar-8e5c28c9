# Diagnóstico do teste: por que ainda não apareceu na UTMify

## 1. Tabela `utmify_envios`: nenhum registro

A consulta retornou **zero linhas**. Não houve status HTTP nem corpo de resposta porque **nenhum envio foi tentado pelo código novo**. Duas razões, ambas confirmadas abaixo:

- O código que grava esses registros ainda **não está publicado** (só existe no preview).
- No caminho do webhook, o processamento para **antes** do envio à UTMify (item 2).

## 2. Tabela `asaas_webhook_eventos`: a fila voltou, mas são reentregas antigas

O webhook voltou a receber (12 eventos entre 02:57 e 03:04 de hoje) — a correção da URL/token funcionou. Porém:

- O único evento de pagamento é `PAYMENT_CONFIRMED` com `event_id` **evt_15e444ff…**, exatamente o mesmo já recebido em 22/08 — ou seja, é **reentrega da fila represada**, não o pagamento do teste de agora.
- Esse evento falhou com `organizacao_nao_localizada`. O detalhe agora registrado mostra: `ref=c9c47644-f2c8-42f2-a5d6-6a91a6341381:basico`, `assinatura=sub_iwido5ufvv2ydwvp`, `cliente=cus_000195954495`.
- Verifiquei os três: **a empresa `c9c47644…` não existe** na tabela `organizations`, e nem a assinatura nem o cliente do Asaas existem em `subscriptions`. É um registro do banco antigo (anterior à migração). Por isso o evento nunca chega à etapa da UTMify.
- Os eventos `SUBSCRIPTION_CREATED` que processaram sem erro pertencem a outra empresa (`b53637ae…`), também da fila antiga.

Conclusão: o pagamento do seu teste de agora **não gerou nenhum evento novo registrado** — o que chegou foi backlog antigo apontando para uma empresa inexistente.

## O que será feito

### 1. Publicar antes de qualquer novo teste
Sem publicar, nem o registro em `utmify_envios` nem os detalhes de falha do webhook valem para a produção. Este é o primeiro passo obrigatório.

### 2. Reenvio manual da cobrança do teste
Rodar a função de reenvio (`reenviarPedidoUtmify`) com o id da cobrança Pix do teste, buscando o estado real no Asaas (pago/pendente, valor, método) e mostrando a resposta exata da UTMify gravada em `utmify_envios`. Preciso do id da cobrança (ou do e-mail/CPF usado no teste, para eu localizar no Asaas).

### 3. Fechar a lacuna do `organizacao_nao_localizada`
- Descartar de forma explícita eventos cujo `externalReference` aponta para empresa inexistente, registrando o motivo como `empresa_do_banco_antigo` em vez de erro genérico — assim o backlog antigo para de poluir o diagnóstico.
- Acrescentar mais um passo na cascata de identificação: procurar a empresa pelo **e-mail/CPF-CNPJ do cliente no Asaas** quando `externalReference`, assinatura e cliente falharem. Isso cobre cobranças criadas antes de o id ficar salvo localmente.

### 4. Envio na criação do Pix (independente do webhook)
Confirmar, com registro em `utmify_envios`, que a geração do Pix dispara o `waiting_payment` — hoje não há prova disso porque a tabela está vazia e os logs do servidor expiram. Se o envio de checkout não estiver ocorrendo, corrigir no fluxo do Pix.

### 5. UTMs continuam vazias
`utm_tracking` segue nulo em todas as empresas. Investigar a passagem das UTMs do navegador até a criação da conta/checkout e corrigir, para que a venda seja atribuída à campanha (hoje iria sem origem, mesmo chegando).

## Itens técnicos

- `src/lib/asaas-webhook.server.ts`: classificação de evento órfão do banco antigo + busca da empresa por e-mail/documento do cliente Asaas.
- `src/lib/assinatura-asaas.functions.ts` / `src/lib/checkout-pix.server.ts`: garantir o envio `waiting_payment` registrado e a persistência de UTMs + IP.
- `src/lib/utmify-reenvio.server.ts`: já pronto; será usado no reenvio do teste.
- Sem alteração de esquema destrutiva; nenhuma mudança visual.

## O que preciso de você

- Publicar o app (ou autorizar que eu peça a publicação antes do próximo teste).
- O id da cobrança Pix do teste (`pay_...`) ou o e-mail/CPF usado, para o reenvio manual.
