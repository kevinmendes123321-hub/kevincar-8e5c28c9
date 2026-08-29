# Depuração direta da listagem de Ordens de Serviço

## Estado confirmado no código

- A tabela real usada para OS é `lancamentos`; usuários sem permissão financeira podem ler a visão operacional `os_operacional` por meio de `origemOS(podeFinanceiro)`.
- A consulta atual já filtra por `organization_id`, ordena por `created_at DESC` e `numero DESC`, pede `count: "exact"` e não possui `.gte()`, `.lte()`, `.limit()` ou `.range()`.
- A chave do React Query é `['lancamentos', podeFinanceiro, orgId]`, portanto já separa organização e origem financeira.
- A query de OS não define `staleTime`; o padrão é `0` (dados imediatamente obsoletos). O contexto de acesso usa `staleTime: 10s`.
- A tela já mostra o total exato retornado pelo backend e a quantidade visível após filtros.

## Implementação temporária de diagnóstico

### 1. Tornar o contexto e a origem consultada visíveis

Em `src/routes/ordens.tsx`, adicionar um bloco temporário de diagnóstico mostrando:

- `organization_id` atual recebido de `useAcesso()`;
- fonte efetivamente consultada: `lancamentos` ou `os_operacional`;
- permissão financeira usada para escolher essa fonte;
- estado da consulta: carregando, sucesso, erro e horário do último retorno.

O bloco será restrito ao super-admin e claramente marcado como diagnóstico temporário.

### 2. Registrar e exibir a resposta em cada etapa

Adicionar `console.log` temporário com:

- organização e fonte consultadas;
- total exato informado pelo backend;
- quantidade de linhas recebidas;
- primeira e última OS da resposta;
- todas as OS de 25 a 28/08 identificadas por `id`, `numero`, `data`, `created_at`, `organization_id` e `status`.

Exibir no painel o mesmo recorte seguro da resposta bruta, antes de qualquer filtro do frontend. Não mostrar nomes, telefones, e-mails, observações ou outros dados pessoais.

Também exibir os totais das etapas:

```text
Resposta bruta do backend -> após completarOS -> após período/pagamento -> após busca/status -> tabela
```

Isso identifica precisamente se as OS desaparecem na fonte, transformação, filtro ou renderização.

### 3. Eliminar cache como variável do teste

Na query de OS:

- manter a chave por `orgId` e `podeFinanceiro`;
- definir explicitamente `staleTime: 0`;
- usar `refetchOnMount: "always"` e `refetchOnWindowFocus: true`;
- adicionar no painel um botão **Atualizar diagnóstico** que executa `refetch()` e mostra o novo horário/resultado;
- não usar dados anteriores como placeholder entre organizações.

### 4. Garantir a consulta sem corte por data

Manter a consulta equivalente a:

```sql
SELECT *
FROM <lancamentos ou os_operacional>
WHERE organization_id = <organização atual>
ORDER BY created_at DESC, numero DESC;
```

Sem filtro de período no backend. O período continuará sendo aplicado somente depois que todas as linhas forem recebidas no navegador.

Como a aplicação não possui uma tabela `ordens_servico`, não será criada nem renomeada tabela: será preservada a fonte existente.

### 5. Comparar tabela financeira e visão operacional

Executar leitura somente leitura no banco para confirmar, para a organização Kevin car:

- contagem e IDs em `lancamentos` entre 25 e 28/08;
- contagem e os mesmos IDs em `os_operacional`;
- presença de `created_at` e `organization_id` na visão;
- se as 172 linhas ficam acessíveis pela fonte correspondente ao papel da conta.

Se a visão operacional estiver incompleta, corrigir somente sua definição/política após confirmar a diferença. Se ambas retornarem corretamente, limitar a correção ao frontend identificado pela instrumentação.

## Validação

1. Entrar com `primeplay.ofcial@gmail.com` e abrir `/ordens` em **Todo o período**.
2. Confirmar no painel a organização Kevin car e a fonte realmente consultada.
3. Acionar **Atualizar diagnóstico** e confirmar 172 registros brutos.
4. Confirmar que as 13 OS de 25 a 28/08 aparecem na resposta bruta e permanecem em cada etapa até a tabela.
5. Confirmar que as mais recentes aparecem no topo por `created_at DESC`.
6. Repetir após nova navegação para provar que não depende do cache anterior.
7. Validar que outra organização continua isolada.

## Escopo e remoção posterior

Nenhum registro, `organization_id`, assinatura, checkout, webhook ou regra financeira será alterado. Após localizar e corrigir a etapa responsável, o painel e os `console.log` temporários serão removidos em uma etapa separada, mantendo apenas a correção definitiva e o contador normal da tela.
