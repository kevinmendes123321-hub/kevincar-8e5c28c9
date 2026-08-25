# Diagnóstico e correção da integração UTMify

## Situação atual (verificada)

- O token `UTMIFY_API_TOKEN` **existe** cadastrado no backend (valor não visível). Não dá para saber daqui se ele é válido — só uma resposta real da UTMify diz isso.
- O envio já acontece em dois momentos: ao gerar Pix / assinatura no cartão (`waiting_payment`) e no webhook do Asaas quando o pagamento é confirmado (`paid`).
- O endpoint usado hoje é `https://api.utmify.com.br/api-credentials/orders` com o header `x-api-token`. Esse é o endpoint oficial da API de credenciais da UTMify; `/v1/orders` não existe nessa API e retornaria 404. Mantemos o endpoint atual.
- Hoje, quando a UTMify responde erro, só é gravado um `console.error` resumido — sem payload, sem corpo completo da resposta. Por isso não dá para saber se o problema é token inválido, payload rejeitado ou envio que nunca ocorreu.

## O que será feito

### 1. Logs completos no envio (`utmify.server.ts`)
- Antes do envio: log de `orderId`, `status`, método, valor e se o token está presente (`token_presente: true/false`, nunca o valor). Se o token vier vazio, log de **alerta explícito** e o motivo do "não enviado".
- Log do payload completo enviado (sem dados sensíveis de cartão — o payload não tem cartão).
- Depois do envio: log de `status HTTP` + corpo completo da resposta, tanto no sucesso quanto no erro.
- Em caso de exceção de rede: log com a mensagem do erro e o `orderId`.

### 2. Logs nos dois pontos de disparo
- No fluxo de Pix/cartão (`assinatura-asaas.functions.ts`): log quando o pedido é montado e quando `registrarPedidoUtmify` termina, incluindo se as UTMs da sessão chegaram ou vieram vazias.
- No webhook do Asaas (`asaas-webhook.server.ts`): log do evento recebido, do `orderId` escolhido (assinatura no cartão / cobrança no Pix) e do resultado do espelhamento.

### 3. Conferência do payload
Revisar o corpo enviado contra o contrato da UTMify e corrigir divergências: `orderId`, `platform`, `paymentMethod`, `status`, `createdAt`/`approvedDate` (formato `YYYY-MM-DD HH:MM:SS` em UTC, exigido pela UTMify), `customer` (name, email, phone, document, country, ip), `products[]` com `priceInCents`, `trackingParameters` com as 7 chaves (`src`, `sck`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`) e `commission`. Campos obrigatórios que hoje podem sair vazios (ex.: e-mail do cliente) passam a gerar aviso no log.

### 4. Resiliência
Manter o comportamento atual: qualquer falha da UTMify (401, 422, timeout) **nunca** bloqueia a exibição do Pix, a confirmação do cartão ou o processamento do webhook — apenas registra o erro exato no log do servidor. Será adicionado um timeout curto para o envio não segurar a resposta ao usuário.

### 5. Teste real
Depois de aplicar, disparo um pedido de teste pelo fluxo de Pix e leio os logs do servidor para dizer exatamente o que a UTMify respondeu (200, 401 token inválido, 422 payload etc.) — e então corrijo a causa ou informo se o token precisa ser trocado.

## Arquivos envolvidos
`src/lib/utmify.server.ts`, `src/lib/assinatura-asaas.functions.ts`, `src/lib/asaas-webhook.server.ts`.
