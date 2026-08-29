# Assinantes arquivados e status vencido — o que os dados realmente mostram

Consultei o banco antes de propor qualquer coisa. Três pontos do diagnóstico não se confirmaram, então o plano corrige o que de fato está errado.

## O que encontrei

**1. Arquivados são 9, não 19 — e o arquivamento foi manual, não automático.**
Todas as 9 organizações arquivadas têm registro no histórico com a ação "arquivar", feita pela conta kevinmendes123321@gmail.com em 22/08 (5 contas de teste "joao bike", "Mateusbike", "Bike") e em 28/08 (Oreia bike, RDCAR, MendesFc10, Capim Lubricenter). Nenhuma rotina automática arquivou nada.
Dessas 9, apenas **Oreia bike** tem dado cadastrado (1 ordem de serviço, de 25/08). As outras 8 não têm nenhuma OS.

**2. A Kauã Elétrica Automotiva NÃO está vencida.**
Hoje ela está com status **teste**, fim do teste em **01/09/2026**, e as **2 ordens de serviço dela são de 25 a 28/08** e estão no banco normalmente. Nada foi ocultado nessa conta.

**3. A conta que virou "Vencida" foi a "Meu Negócio".**
Em 29/08 às 01:09 a rotina automática mudou "Meu Negócio" de ativa para vencida, com o motivo "Pagamento vencido há mais de 3 dias". Essa é a organização em que o e-mail kevinmendes123321@gmail.com entra. Ela tem 159 OS, mas **a mais recente é de 21/08** — não existe nenhum serviço de 25 a 28/08 nessa organização.
Os serviços de 25 a 28/08 que você procura (8 lançamentos, o último em 28/08 às 19:15) estão na organização **Kevin car**, cujo dono é primeplay.ofcial@gmail.com. A Kevin car está **ativa**.

**4. A lista de OS não filtra por status de assinatura nem esconde datas.**
A consulta busca por organização e aplica só o período escolhido na tela (padrão do mês corrente, e o período pode vir da URL). Não há nenhum corte em 25/08.

Conclusão: os dados nunca sumiram; eles estão em outra organização. O que precisa de correção é o status de assinatura e, se for o caso, o desarquivamento pontual.

## O que proponho fazer

1. **Reativar a assinatura da "Meu Negócio"**: status volta para ativa, com vencimento futuro, e o motivo fica registrado no histórico.
2. **Restaurar apenas a "Oreia bike"** (única arquivada com dado real): tira o arquivamento, reativa membros e coloca a assinatura em teste com prazo futuro.
3. **Kauã Elétrica**: não mexer no status (já é teste válido até 01/09). Se você quiser mesmo assim deixá-la ativa em plano pago, digo na resposta e ajusto.
4. **Não mexer** nas outras 8 arquivadas (contas de teste sem nenhum dado) e não alterar a Kevin car, que já está ativa.
5. **Nenhuma mudança na consulta de OS** — ela não filtra por data além do período escolhido na tela. Se ainda faltar OS na sua tela depois disso, é a conta/organização usada no login (Meu Negócio x Kevin car).

## Detalhes técnicos

- Atualização de dados (sem migration de schema): `subscriptions` de "Meu Negócio" para `status = 'ativa'` com `data_vencimento`/`proxima_cobranca` futuras; `organizations.arquivada_em = null` e `organization_members.ativo = true` para "Oreia bike", com sua assinatura em `teste` e `teste_fim` futuro.
- Cada alteração registrada em `subscription_history` com ação "restaurar"/"ativar" e o motivo.
- Nenhuma alteração em RLS, preços, tokens, checkout, Asaas ou nas consultas de `src/routes/ordens.tsx`.

## Antes de executar

Confirme se quer também restaurar as outras arquivadas (RDCAR, MendesFc10, Capim Lubricenter e as 5 contas "bike"), lembrando que nenhuma delas tem dado cadastrado.
