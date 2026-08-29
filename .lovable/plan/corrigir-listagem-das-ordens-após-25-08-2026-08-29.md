# Corrigir listagem das Ordens após 25/08

## Diagnóstico confirmado

- A organização **Kevin car** possui **172 OS** no banco.
- Existem **13 OS criadas desde 25/08**, incluindo as OS `#0160` a `#0173` (há uma lacuna na numeração).
- As mais recentes são `#0171`, `#0172` e `#0173`, criadas em 28/08.
- Cinco registros criados em 25/08 possuem a data operacional `24/08`; por isso a ordenação deve usar `created_at`, e não apenas o campo `data`.
- A query atual não possui `.limit()` nem `.range()`, mas pede `.order("data", { ascending: true })` e depois tenta reordenar grupos no navegador. Essa combinação não garante que as OS recém-criadas fiquem no topo.
- O card “Serviços” mostra apenas a quantidade após filtros de período/pagamento; ele não comprova quantas linhas vieram do banco.

## Implementação

### 1. Consulta determinística

Em `src/routes/ordens.tsx`:

- Trocar a ordenação da consulta para `created_at DESC`.
- Solicitar `count: "exact"` na mesma consulta.
- Manter o filtro explícito por `organization_id` e a chave de cache por organização.
- Não adicionar limite ou paginação nesta correção; as 172 linhas devem ser carregadas.

### 2. Ordenação final da tabela

- Incluir `created_at` no modelo usado pela listagem.
- Ordenar a lista final por `created_at` descendente, com `numero` descendente como desempate.
- Ajustar o agrupamento para não desfazer essa ordem. Assim, as 13 OS criadas de 25 a 28/08 aparecem antes das antigas, mesmo quando uma delas tem uma data operacional anterior.
- Preservar os filtros de busca, situação, pagamento e período “Todo o período”.

### 3. Contagem visível

Exibir junto ao cabeçalho da tabela:

- **172 registros carregados**: total exato retornado pela consulta ao banco.
- Quando busca ou filtros estiverem ativos, mostrar também quantos estão visíveis, por exemplo: **12 de 172 exibidos**.

O contador não será calculado apenas pelo array filtrado; o total de 172 virá do `count` exato da consulta.

## Validação

1. Abrir `/ordens` com a conta `primeplay.ofcial@gmail.com` e selecionar “Todo o período”.
2. Confirmar **172 registros carregados**.
3. Confirmar `#0173`, `#0172`, `#0171` e as demais recentes no topo, seguindo `created_at DESC`.
4. Confirmar que as 13 OS criadas desde 25/08 estão presentes.
5. Confirmar que filtros alteram apenas a quantidade exibida, sem alterar o total carregado.
6. Confirmar que a conta de **Meu Negócio** continua isolada e não recebe as OS da Kevin car.
7. Como `www.meugestorpro.com` está hospedado na Vercel, publicar essa versão lá e repetir a validação no domínio; validar apenas o preview não atualiza esse domínio.

## Escopo

Nenhum dado, `organization_id`, RLS, assinatura, checkout ou webhook será alterado. A correção é somente na consulta, ordenação e indicação de contagem da tela de Ordens.
