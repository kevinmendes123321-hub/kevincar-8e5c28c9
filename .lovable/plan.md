# Rastreamento Meta — eventos completos

Pixel mantido: **1779409399534676**. Correspondência com hash mantida na CAPI. Sem banner de consentimento.

Nada de visual, cadastro, autenticação, banco ou checkout muda — só chamadas de rastreamento.

## Eventos

| Evento | Onde dispara | Como |
|---|---|---|
| PageView | Todas as rotas públicas, a cada mudança de rota | Pixel (já existe, com trava anti-duplicidade) |
| ViewContent | Landing (`/` deslogado) e `/inicio` | Pixel (já existe) |
| RegistrationStarted | Clique em "Criar conta" / "Começar grátis" / "Teste grátis" | Pixel + CAPI |
| RegistrationStepCompleted | Ao concluir cada etapa do cadastro (`step: 1, 2, 3`) | Pixel + CAPI, uma vez por etapa |
| CompleteRegistration | Só após conta + organização criadas com sucesso | Pixel + CAPI, `content_name: "Teste grátis Gestor Pro"` |
| ViewPlans | Abrir `/plano` ou tela de planos | Pixel + CAPI |
| InitiateCheckout | Escolher plano e avançar | Pixel + CAPI, com plano, período, value, currency BRL |
| AddPaymentInfo | Após escolher Pix ou cartão e avançar | Pixel + CAPI |
| Purchase | Só no webhook, com pagamento confirmado | Somente CAPI, com value, BRL, plano, período, transaction_id |

`StartTrial` atual é substituído por `RegistrationStarted`/`CompleteRegistration` conforme pedido (deixa de ser disparado).

## Deduplicação

- `event_id` gerado uma única vez no navegador e reutilizado no Pixel e na CAPI.
- PageView: trava por rota (já existe).
- RegistrationStarted, ViewPlans, RegistrationStepCompleted: trava por sessão/etapa, para não repetir em re-render ou volta de etapa.
- Purchase: `event_id` determinístico pelo ID da cobrança (`purchase_<id>`) e gravação de marca de "já enviado" na cobrança, evitando duplicidade em reenvio do webhook.

## Privacidade

Nenhum parâmetro de evento leva nome, e-mail, telefone, CPF ou CNPJ. Esses dados só aparecem no campo de correspondência da CAPI, com hash SHA-256 (e-mail, telefone, nome). CPF/CNPJ nunca são enviados.

## Arquivos alterados

- `src/lib/meta-pixel.ts` — novos nomes de evento (custom + padrão), helper de "disparar só uma vez".
- `src/lib/meta-eventos.ts` — suporte aos eventos novos e ao parâmetro `step`.
- `src/lib/meta-capi.functions.ts` — aceitar os novos eventos e `step` na validação.
- `src/lib/meta-capi.server.ts` — tipos de evento ampliados.
- `src/routes/criar-conta.tsx` — RegistrationStarted, RegistrationStepCompleted (1/2/3), CompleteRegistration com `content_name`.
- `src/components/marketing/pagina-vendas.tsx` e `src/routes/inicio.tsx` — RegistrationStarted nos botões de "Começar grátis"/"Teste grátis".
- `src/routes/plano.tsx` — ViewPlans, InitiateCheckout, AddPaymentInfo (Pix/cartão).
- `src/routes/plano_.checkout.tsx` — AddPaymentInfo e ajuste do InitiateCheckout existente (período correto).
- `src/lib/asaas-webhook.server.ts` — Purchase com `transaction_id`, plano e período + guarda de envio único.

Sem migração de banco, exceto (se necessário) uma coluna simples de controle "purchase já enviado" na tabela de cobranças, para a garantia de não duplicar.

## Validação

Com o `test_event_code` já configurado (TEST95465), percorro no navegador: landing → clique em criar conta → 3 etapas → cadastro concluído → página de planos → escolha de plano → escolha de Pix, e confirmo em Eventos de Teste quais eventos chegaram pelo Pixel, quais pela CAPI e quais foram deduplicados. Purchase é confirmado pelo log do webhook (não dá para simular pagamento real).
