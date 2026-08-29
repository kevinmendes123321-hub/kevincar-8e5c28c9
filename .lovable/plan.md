# Diagnóstico: dados "somem" depois de 25/08

## O que já foi verificado (com evidência)

1. **Banco correto.** `.env` do projeto aponta `VITE_SUPABASE_URL` e `SUPABASE_URL` para o mesmo banco de produção (`https://dmzlqikfqlclsrtgovok.supabase.co`). Não há dois bancos envolvidos na troca de domínio.

2. **Nenhum dado foi perdido.** Na organização **Kevin car** (`926bf35f…`) existem lançamentos criados depois de 25/08:
   - 26/08: 1 lançamento
   - 27/08: 2 lançamentos + 3 clientes + 4 veículos
   - 28/08: 3 lançamentos + 3 veículos (último às 19:15 de 28/08)
   Total da organização: 172 lançamentos e 4 clientes.

3. **Nada foi parar em outra organização por causa do domínio.** Os registros de 26–28/08 em outros `organization_id` pertencem a contas de outros donos (Gs car, Kauã Elétrica), com owners diferentes — são clientes distintos da plataforma, não dados migrados.

4. **RLS não bloqueia por data.** `can_access_org` só compara a organização do usuário; `org_ativa` só olha o plano — nenhuma regra corta registros a partir de 25/08.

5. **Ponto suspeito encontrado:** a assinatura da Kevin car está `status = ativa`, mas com `data_vencimento = 2026-08-25` e `status_pagamento = vencido`. A data bate exatamente com o corte relatado, então precisa ser descartada como causa dos bloqueios de tela.

## Hipóteses restantes (a confirmar antes de qualquer correção)

- **Sessão/conta diferente no novo domínio**: ao entrar em `www.meugestorpro.com` a sessão é nova; se o login foi feito com outro e-mail, `current_org_id()` devolve outra organização e a tela fica "vazia" a partir da data em que ele passou a usar a outra conta.
- **Filtro de período nas telas** (Dashboard/Ordens/Relatórios) preso a um intervalo antigo salvo em preferências locais.
- **Bloqueio parcial por plano vencido**, escondendo listas em vez de mostrar aviso.

## Passos do diagnóstico

1. Ler, na sessão real do navegador, qual `user_id`, e-mail e `organization_id` o app está usando no novo domínio, e comparar com o owner da Kevin car (`3f7a48aa…`).
2. Rodar as mesmas consultas de clientes/OS com a sessão autenticada (RLS ligada) e conferir se o retorno inclui os registros de 26–28/08.
3. Conferir o filtro de período efetivo nas telas de Clientes, Ordens e Dashboard, incluindo o que está gravado em preferências locais.
4. Conferir se algum gate de plano está ocultando dados em vez de apenas restringir ações.

## Depois do diagnóstico

Com a causa confirmada, aplico a correção mínima correspondente (ajuste de filtro/gate na interface, ou orientação de login na conta correta). Nenhuma alteração de banco, RLS, assinaturas, cobranças ou dados será feita nesta etapa.
