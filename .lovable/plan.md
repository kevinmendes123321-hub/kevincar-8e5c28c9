# Corrigir erro ao salvar lançamento (data_prevista_pagamento)

## O que foi verificado

1. **Onde o campo é enviado:** `src/routes/ordens.tsx` (linha ~675) envia `data_prevista_pagamento` no payload do lançamento, preenchido apenas quando a situação de pagamento é "A prazo"; e é lido de volta na edição (linha ~390).
2. **A coluna existe no banco:** consulta ao esquema confirma `lancamentos.data_prevista_pagamento` do tipo `date`. Também confirmadas `situacao_pagamento` e `valor_recebido`.
3. **Migration:** nenhuma migration pendente é necessária — a coluna já está aplicada e os tipos gerados (`src/integrations/supabase/types.ts`) já a incluem.
4. **Funcionalidade:** a previsão de pagamento continua em uso (situação "A prazo"), então o campo não deve ser removido.

## Causa

O erro "Could not find the 'data_prevista_pagamento' column ... in the schema cache" é do cache de esquema da API de dados, que ficou desatualizado após a coluna ser criada. Não é um problema de código nem de dados.

## Correção proposta

- Emitir a recarga do cache de esquema da API (`NOTIFY pgrst, 'reload schema'`) — operação sem efeito sobre dados, RLS, organizações, assinaturas ou Asaas.
- Nenhuma coluna nova, nenhuma alteração de payload, nenhum dado existente tocado.

## Teste após a correção

- Criar um novo lançamento com situação "Pago" e salvar.
- Criar um lançamento com situação "A prazo" informando a data prevista e salvar.
- Editar um lançamento existente e confirmar que a data prevista carrega e salva corretamente.
