# Auditoria — "Recebido R$ 0,00" no Dashboard

Somente leitura: nenhum dado foi alterado.

## 1. O que o banco mostra hoje (período 01/08 a 24/08/2026)

| Situação | Lançamentos | Valor (valor + scanner) |
|---|---|---|
| pago | 26 | R$ 2.240,00 |
| pendente | 17 | R$ 1.360,00 |
| **Total** | **43** | **R$ 3.600,00** |

Base inteira: 142 lançamentos com `situacao_pagamento = 'pago'` (e `pago = true`) e 17 com `pendente`. Não existe nenhuma linha com o campo nulo ou inconsistente entre `pago` e `situacao_pagamento`.

**Os dados estão corretos. Nada foi apagado, zerado ou marcado indevidamente.**

## 2. Como o pagamento é identificado

- Antes: coluna booleana `lancamentos.pago`.
- Hoje: coluna `lancamentos.situacao_pagamento` (`pago`, `pendente`, `pago_parcialmente`, `a_prazo`, `garantia`, `cortesia`) + `valor_recebido` para pagamento parcial. Default da coluna: `'pendente'`.
- A coluna antiga `pago` continua existindo e permanece coerente (142 true / 17 false), então não houve perda de informação.

## 3. Quando os registros mudaram

Todas as 159 ordens têm `updated_at` em **24/08/2026 04:38 UTC** — o momento do backfill que copiou `pago` para `situacao_pagamento`. Ou seja: entre a troca do botão "Pago" pelo seletor e esse backfill, **`situacao_pagamento` estava vazio/`pendente` em todos os registros**, e o Dashboard — que já lia apenas o novo campo — mostrava exatamente o que você viu: Recebido R$ 0,00 e Pendente = 100% do faturamento.

## 4. Estado atual do cálculo (`src/routes/index.tsx`)

O cálculo em vigor no código já é o correto:

- Faturamento = soma de `valor + valor_scanner` do período;
- Pendente = soma das OS de receita não pagas (desconta `valor_recebido` no parcial, ignora garantia/cortesia);
- Recebido = Faturamento − Pendente.

Com os dados atuais isso resulta em **Recebido R$ 2.240,00 / Pendente R$ 1.360,00**. Se a tela ainda mostra R$ 0,00, é bundle antigo em cache (PWA/service worker) — basta recarregar; nenhum dado precisa ser tocado.

## 5. Duas imprecisões reais encontradas no cálculo (correção mínima sugerida)

1. `Recebido = Faturamento − Pendente` faz com que orçamentos, recusados e cancelados (que não entram no "Pendente") sejam contados como **recebidos**. Hoje o período não tem esses status, mas o erro aparece assim que existir um orçamento em aberto.
2. `Faturamento total` usa todos os lançamentos do período, incluindo cancelado/recusado/garantia/cortesia, enquanto `src/lib/financeiro.ts` (usado em Relatórios) já exclui esses casos — os dois números podem divergir entre Dashboard e Relatórios.

**Correção mínima e segura (só front-end, nenhum SQL):** no Dashboard, calcular Recebido somando diretamente as OS de receita pagas (`pago` = total; `pago_parcialmente` = `valor_recebido`), em vez de subtrair, e alinhar o Faturamento ao mesmo filtro de status já usado em `src/lib/financeiro.ts`.

## 6. Respostas diretas

1. Causa: janela entre a troca do botão "Pago" e o backfill de `situacao_pagamento`; o campo novo estava vazio.
2. Dados no banco: corretos e coerentes com o `pago` antigo.
3. Pagos: 142 no total (26 no período).
4. Pendentes: 17 (todos dentro do período).
5. Recebido correto: R$ 2.240,00.
6. Pendente correto: R$ 1.360,00.
7. Arquivo envolvido: `src/routes/index.tsx` (cálculo de `recebido`/`totalGeral`).
8. Correção: apenas o item 5 acima — nenhuma alteração de dados, RLS, Asaas ou assinaturas.

Nada foi implementado. Aguardo sua autorização para aplicar apenas a correção de cálculo do item 5.
