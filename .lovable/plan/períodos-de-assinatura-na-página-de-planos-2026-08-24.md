# Períodos de assinatura na página de Planos

Adicionar um seletor de período (Mensal, Trimestral, Semestral, Anual) acima dos 3 cards existentes, mantendo o visual atual. Só o preço e as informações de cobrança mudam — nada de cards novos.

## O que o usuário vai ver

- Seletor horizontal acima dos cards, com a opção ativa destacada em verde. No mobile vira uma grade compacta de 4 colunas (rótulo em cima, desconto em texto miúdo embaixo: "Sem desconto", "10% OFF", "15% OFF", "25% OFF").
- Os mesmos 3 cards (Básico, Profissional, Premium), mesmos ícones, mesma lista de recursos, selo "MAIS ESCOLHIDO" no Profissional.
- No período mensal, o preço continua como hoje: R$ 39,90 /mês.
- Nos demais períodos: `R$ 107,73 / 3 meses` e, abaixo em texto menor, `Equivale a R$ 35,91/mês • Economize 10%`.
- O bloco de assinatura atual (plano, status, próxima cobrança, botão renovar) continua igual, com o período contratado exibido junto (ex.: "Premium · Anual").

## Valores

| Plano | Mensal | Trimestral (10%) | Semestral (15%) | Anual (25%) |
|---|---|---|---|---|
| Básico | 39,90 | 107,73 | 203,49 | 359,10 |
| Profissional | 69,90 | 188,73 | 356,49 | 629,10 |
| Premium | 99,90 | 269,73 | 509,49 | 899,10 |

Os valores são calculados no servidor a partir do preço mensal atual × meses × (1 − desconto), conferindo exatamente com a tabela acima. O frontend nunca envia valor.

## Pagamento (Asaas)

Reaproveita 100% o fluxo já existente (Pix nativo, cartão transparente e checkout hospedado) — nenhuma integração nova.

- O período escolhido passa a viajar junto com o plano nas funções de servidor já existentes.
- O ciclo enviado ao Asaas passa de fixo `MONTHLY` para `MONTHLY`/`QUARTERLY`/`SEMIANNUALLY`/`YEARLY`, e o valor da assinatura é o total do período.
- O webhook, que hoje confere o valor recebido contra a mensalidade, passa a conferir contra o valor do período contratado — sem isso, pagamentos trimestrais/anuais seriam recusados como "valor divergente".
- Início e vencimento continuam vindo das datas absolutas que o próprio Asaas devolve (`dueDate` / `nextDueDate`), então a validade acompanha o ciclo automaticamente.

## Alterações técnicas

Banco (uma migração):
- `public.subscriptions`: nova coluna `periodo text not null default 'mensal'` com CHECK em (mensal, trimestral, semestral, anual). Assinaturas existentes ficam como `mensal` — nenhum dado alterado, nenhuma outra coluna, nada de RLS.

Arquivos:
- `src/lib/periodos.ts` (novo): tipos, meses, descontos, rótulos e cálculo de valor/valor equivalente por mês. Fonte única compartilhada.
- `src/lib/precos.server.ts`: `valorDoPlano(plano, periodo)` retornando o total do período (mensal continua o comportamento atual), `periodoValido()` e descrição do plano com o período.
- `src/lib/assinatura-asaas.server.ts`: repassa o ciclo e o valor total nas criações de assinatura Pix, cartão e checkout recorrente.
- `src/lib/assinatura-asaas.functions.ts`: valida e propaga `periodo` nas funções `criarCheckoutAssinatura`, `prepararPagamentoPix` e `confirmarPagamentoCartao`, e grava `periodo` na linha de `subscriptions`.
- `src/lib/asaas-webhook.server.ts`: confere o valor pago contra o valor do período da assinatura, em vez da mensalidade fixa.
- `src/routes/plano.tsx`: seletor de período, preços dinâmicos nos cards, linha "Equivale a …", período repassado ao checkout e exibido na assinatura atual.

Não muda: recursos e limites dos planos, autenticação, organizações, usuários, permissões, RLS, nem qualquer outra página.

## Testes

- Mensal continua cobrando exatamente como hoje (nenhuma regressão para assinaturas ativas).
- Trocar o período atualiza os 3 cards para os valores da tabela.
- Assinatura anual do Premium gera cobrança de R$ 899,10 com ciclo anual no Asaas e vencimento 12 meses à frente.
- Layout do seletor conferido em largura de iPhone.
