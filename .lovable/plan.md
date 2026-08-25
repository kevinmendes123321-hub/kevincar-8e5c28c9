# Check-up do fluxo Asaas → banco → UTMify

## O que verifiquei agora (dados reais, não suposição)

**Banco / eventos**
- `asaas_webhook_eventos`: 20 linhas. As duas mais recentes chegaram às **04:28 de hoje** e foram processadas **sem erro** (`erro = null`) — são `SUBSCRIPTION_CREATED` das assinaturas `sub_ci059cgdju2jvdpi` (profissional, R$ 69,90) e `sub_n4fvs7vrbsdetwhh` (básico, R$ 39,90), ambas Pix, da empresa `joao bike` (primeplay.ofcial@gmail.com), que **existe neste banco**. Ou seja: o ambiente que você testou agora já está ligado a este backend e o webhook está autenticando (200 OK).
- Os erros `organizacao_nao_localizada` são todos das 02:58/03:04 — backlog do teste anterior, feito no banco antigo.
- `subscriptions`: a assinatura do `joao bike` está `ativa` / `confirmado`, atualizada às 04:28 pelo próprio webhook.
- `utmify_envios`: **ainda 0 linhas** — o código que grava esse registro não está publicado; o site em produção roda a versão anterior.

**Asaas**
- Webhooks cadastrados: 2, ambos habilitados e **não interrompidos** — "Gestor Pro Lovable Oficial" (`kevincar.lovable.app`, 4 eventos) e "Gestor Pro Produção" (URL de projeto, 9 eventos).
- A cobrança gerada agora, `pay_h7eswlvp30piqer3`, está **PENDING**. Nenhum evento `PAYMENT_RECEIVED`/`PAYMENT_CONFIRMED` existe na base — nenhum Pix de teste foi efetivamente pago até agora. Sem pagamento, não há como a UTMify receber o `paid`.

**RLS**
- `organizations`, `subscriptions`, `asaas_webhook_eventos`, `utmify_envios`, `assinatura_pagamentos`, `app_roles`: RLS ativado em todas, com política. `asaas_webhook_eventos` e `utmify_envios` são leitura só para super admin, sem acesso anônimo.
- O verificador aponta 1 tabela com RLS ligado e nenhuma política (fica inacessível, não exposta) e 19 funções `SECURITY DEFINER` chamáveis por usuário logado — nenhuma delas é crítica por si só, mas vale revisar em bloco à parte.

## O que fazer, em ordem

1. **Publicar** o app. É o que liga o registro em `utmify_envios` e as melhorias de identificação do webhook em produção.
2. **Consolidar o webhook do Asaas em uma URL só** — manter a que corresponde ao domínio que você vai usar de verdade e desativar a outra, para não processar o mesmo evento duas vezes.
3. **Pagar de fato** o Pix `pay_h7eswlvp30piqer3` (ou gerar outro e pagar). Esse é o passo que falta: todos os testes até aqui pararam em PENDING.
4. Eu consulto `utmify_envios` e mostro, linha a linha, o status HTTP e a resposta exata da UTMify nos dois momentos (`waiting_payment` e `paid`), além do evento correspondente em `asaas_webhook_eventos`.

## Itens que dependem só de você (não tenho acesso)

- **Vercel — variáveis:** confirmar que `ASAAS_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `UTMIFY_API_TOKEN`, `ASAAS_WEBHOOK_TOKEN`, `RESEND_API_KEY` e `TURNSTILE_SECRET_KEY` estão **sem** prefixo `VITE_` e apenas em Production/Preview. Só podem ter `VITE_` a URL do backend, a chave publicável e o id do pixel da UTMify.
- **Asaas — chaves de API:** revogar chaves antigas/de teste que não estejam mais em uso.
- **Vercel — Runtime Logs:** deixar aberto durante o próximo teste; se aparecer "Missing environment variable", é sinal de variável de servidor faltando.

## Ajuste de código previsto (pequeno)

Nenhum ajuste é necessário para o fluxo funcionar. Único ponto opcional: registrar também em `utmify_envios` o momento em que a assinatura é criada sem cobrança imediata, para o rastro ficar completo mesmo quando o Pix demora a ser gerado.
