# Diagnóstico: Pix confirmado não chegou na UTMify

## O que os dados mostram (verificado agora)

1. **Nenhum log de servidor na última hora** — nem na versão publicada nem na de preview. Ou seja, não há registro do envio da UTMify no momento em que você gerou o Pix. Os logs do worker são efêmeros e de janela curta, então esse caminho de diagnóstico é pouco confiável para um teste feito minutos antes.

2. **O webhook do Asaas não recebeu nada desde 22/08.** A tabela de eventos (`asaas_webhook_eventos`) tem apenas 6 registros, o mais recente de 22/08 às 16:31. Não existe nenhum evento `PAYMENT_RECEIVED`/`PAYMENT_CONFIRMED` referente ao teste de agora. Como o envio `paid` para a UTMify só acontece dentro do processamento do webhook, ele **nunca foi disparado** — a UTMify não atualizou porque o evento não chegou ao sistema.

3. Os dois últimos eventos de 22/08 falharam com `organizacao_nao_localizada`, ou seja, mesmo quando chegam, alguns eventos não são associados a nenhuma empresa e param antes do espelhamento na UTMify.

4. **Nenhuma empresa tem `utm_tracking` preenchido** (todas nulas). Isso indica que o passo que salva UTMs e o IP do visitante no checkout também não gravou nada — sem isso, o pedido enviado no webhook vai sem UTMs e sem IP real.

Conclusão: o problema principal **não** é o formato do payload da UTMify — é que o webhook do Asaas não está chegando (URL/token/eventos não configurados na conta usada no teste), e não há rastro persistente para confirmar o envio `waiting_payment` na geração do Pix.

## O que será feito

### 1. Registro persistente dos envios à UTMify
Nova tabela `utmify_envios` (org, order_id, status enviado, método, valor, HTTP status, resposta resumida, origem `checkout`/`webhook`, data). Toda chamada — sucesso ou erro — grava uma linha. Assim a resposta para "o envio aconteceu? o que a UTMify respondeu?" passa a ser uma consulta ao banco, não um log que expira.

### 2. Correção do webhook do Asaas
- Conferir o endpoint cadastrado no Asaas (o ambiente usado no teste) e confirmar que aponta para a URL pública correta, com o token no header `asaas-access-token` igual ao secret salvo, e com os eventos de pagamento habilitados.
- Ampliar o registro de eventos recebidos: gravar sempre o evento, inclusive quando a assinatura/organização não é localizada, com o motivo detalhado (qual id foi tentado em cada etapa da cascata) para eliminar o `organizacao_nao_localizada`.
- Vincular a cobrança à empresa também pelo id de cobrança já conhecido no checkout, quando `externalReference`, assinatura e cliente falharem.

### 3. Gravação das UTMs e do IP no checkout
Investigar e corrigir o motivo de `utm_tracking` estar nulo em todas as empresas: garantir que a captura no checkout Pix e cartão realmente persista (`utm_source`, `utm_medium`, `utm_campaign`, `src`, `sck` e `_ip`), com log/registro quando vier vazio.

### 4. Reenvio manual e teste real
- Função administrativa para reenviar à UTMify um pedido já pago (pelo id da cobrança), útil para recuperar o teste atual e qualquer venda perdida.
- Depois de aplicar: gerar um Pix de teste, pagar, e mostrar as linhas de `utmify_envios` com o status HTTP e a resposta exata da UTMify nos dois momentos (`waiting_payment` e `paid`).

## Arquivos e itens técnicos

- Migração: tabela `utmify_envios` com RLS (leitura só para super admin) e GRANTs; sem alteração destrutiva.
- `src/lib/utmify.server.ts`: gravação do resultado de cada envio.
- `src/lib/asaas-webhook.server.ts`: log detalhado da cascata de identificação e fallback por id de cobrança.
- `src/lib/assinatura-asaas.functions.ts`: garantir persistência de UTMs + IP e registrar o envio de checkout.
- Verificação da configuração do webhook no Asaas (URL, token, eventos).
