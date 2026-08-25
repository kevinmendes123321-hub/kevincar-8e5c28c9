# Contas com teste vencido ainda aparecem como "Teste / Básico"

## O que está acontecendo

Consultei as assinaturas: hoje é 25/08/2026 e existem 4 contas (Gs car, Capim Lubricenter, MendesFc10, RDCAR) com fim do teste em 24/08/2026 — ou seja, já venceram — mas o registro continua gravado com status `teste` e plano `basico`.

O acesso dessas contas já está bloqueado pela correção anterior (o teste vencido não libera mais nada). O que não muda é o **rótulo na lista de assinantes**, porque a tela mostra literalmente o campo status ("Teste") e o campo plano ("Básico") gravados no banco, e nada nunca troca esse status quando o prazo acaba.

## O que vou fazer

### 1. Encerrar o teste automaticamente
Quando o prazo do teste passar, a assinatura passa a ficar com status **Vencida** (nada é apagado, os dados continuam guardados):

- Ampliar a rotina que já existe de "vencimento automático" para também tratar o caso do teste: teste com data de fim anterior a hoje vira Vencida e o motivo fica registrado no histórico da assinatura.
- Essa rotina é executada quando o usuário entra no sistema e quando o painel de assinantes é carregado, então as contas se regularizam sozinhas.
- Corrigir de uma vez as 4 contas já vencidas hoje.

### 2. Deixar a lista de assinantes honesta
Na tela `/assinantes`:

- Coluna Plano: teste vencido deixa de mostrar "Básico"/"Teste Premium" e passa a mostrar **Sem plano**.
- Coluna Status: mostra **Vencida** em vez de "Teste".
- Vencimento continua preenchido com a data em que o teste terminou.

### 3. Coerência com o bloqueio
Como o status passa a ser "vencida", o usuário dessas contas vê a tela "Sua assinatura venceu" com o botão para escolher um plano — mesmo comportamento já usado para assinaturas pagas vencidas.

## Detalhes técnicos

- Atualizar `public.sincronizar_vencimento_assinatura` para cobrir `status = 'teste' AND teste_fim < current_date` → `status = 'vencida'`, com registro em `subscription_history` (`acao = 'teste_encerrado'`).
- Migration com `UPDATE` corretivo para as assinaturas em teste já expiradas.
- `src/routes/assinantes.tsx`: `rotuloPlano`, `PlanoBadge` e o badge de status passam a considerar teste expirado como "Sem plano"/"Vencida".
- `src/lib/assinaturas.functions.ts` já bloqueia teste expirado; nenhuma mudança adicional necessária lá.
