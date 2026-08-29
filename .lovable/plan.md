# Parar as alterações e verificar antes de restaurar

Antes de propor qualquer restauração, consultei o banco agora. Os três pontos relatados **não se confirmam nos dados**, então restaurar o backup traria risco de perder o que foi cadastrado depois — por isso o plano começa por evidência e só restaura se você confirmar.

## O que o banco mostra neste momento

- **Nada está misturado entre as contas.** Cada organização tem um único dono e nenhum usuário pertence a duas empresas.
  - Kevin car (dono primeplay.ofcial@gmail.com): 172 ordens, soma total R$ 14.020, última em 28/08.
  - Meu Negócio (dono kevinmendes123321@gmail.com): 159 ordens, soma total R$ 13.040, última em 21/08.
  - Em agosto: Kevin car 56 OS / R$ 4.800; Meu Negócio 43 OS / R$ 3.600.
- **Não existe R$ 17.200 em nenhuma das duas contas** — nem no total, nem no mês. O valor da tela precisa ser identificado (qual página, qual período e qual card) antes de qualquer conclusão.
- **Kauã Elétrica Automotiva não está desativada.** Está em teste válido até 01/09/2026, não arquivada, dono ativo, com as 2 ordens dela intactas.
- **Contador de assinantes: 7 organizações não arquivadas** (Gs car, Kauã, Kevin car, Meu Negócio, Mosca mecânico, Oreia bike, Teste). Nenhuma caiu de 6 para 5; o painel pode estar contando com um filtro de status/plano aplicado.

## O que proponho fazer

1. **Congelar mudanças**: nenhuma alteração adicional em consultas, filtros, RLS ou dados até você confirmar. As correções de isolamento já aplicadas ficam como estão (elas não movem nem apagam registro nenhum).
2. **Remover a instrumentação temporária** da tela de Ordens de Serviço (painel de diagnóstico e logs), voltando a tela ao estado normal com o contador de registros.
3. **Identificar a origem dos números que você viu**: me diga (ou eu reproduzo com print) em qual tela apareceu R$ 17.200 e onde os assinantes aparecem como 5. Com isso comparo o valor exibido contra a soma real por organização e corrijo apenas o cálculo da tela, se houver divergência.
4. **Kauã Elétrica**: se você quiser que ela deixe de ser teste e passe a ativa em plano pago, faço essa alteração pontual — hoje ela já está válida e nada foi perdido.
5. **Restauração do backup**: fica disponível, mas **não é executada por padrão**. O backup foi gerado em 29/08 04:03 e restaurá-lo agora reverteria também tudo que foi cadastrado depois desse horário. Só executo mediante sua confirmação explícita, e antes disso gero um segundo snapshot do estado atual para nada ser perdido nos dois sentidos.

## Detalhes técnicos

- Nenhum `organization_id` foi alterado, movido ou duplicado em nenhuma etapa anterior; verificação por contagem e soma por organização confirma isso.
- `organization_members` tem exatamente um vínculo por usuário; não há acesso cruzado por membro.
- Alterações previstas nesta etapa: apenas remoção do bloco de diagnóstico em `src/routes/ordens.tsx`. Nenhuma migration, nenhuma alteração de RLS, preços, checkout, webhooks ou tokens.

## Confirme para eu seguir

- Quer que eu **remova a instrumentação** e investigue os números das telas (recomendado), ou
- Quer mesmo que eu **restaure o backup de 29/08 04:03**, aceitando perder o que foi cadastrado depois desse horário?
