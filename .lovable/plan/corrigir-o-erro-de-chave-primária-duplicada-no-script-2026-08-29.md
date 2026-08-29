# Corrigir o erro de chave primária duplicada no script

## O que aconteceu

O erro `multiple primary keys for table "agenda_bloqueios" are not allowed` não vem de uma chave primária duplicada dentro do arquivo — no script ela aparece uma única vez. Acontece porque a tabela **já existia** no projeto novo (de uma execução anterior, provavelmente do `01-schema.sql` do ZIP). Como as tabelas usam `create table if not exists`, a criação é pulada, mas as linhas seguintes tentam adicionar de novo a chave primária que já está lá.

Ou seja: o script funciona em banco vazio, mas não é re-executável. É isso que será corrigido.

## Correção

Gerar `gestor-pro-completo-v2.sql` totalmente idempotente, podendo ser rodado quantas vezes for preciso, mesmo com o banco parcialmente criado:

- Cada chave primária, unique, check e chave estrangeira passa a ser adicionada só se ainda não existir (bloco que ignora "constraint já existe").
- Índices já usam `if not exists`; os que não usarem serão ajustados.
- Enums, tabelas, funções, triggers e políticas também ficam à prova de re-execução (triggers e políticas são recriados com remoção prévia).
- Os dados continuam com `on conflict do nothing`, então nada duplica.

## Como você vai usar

1. Não precisa apagar nada no projeto novo: rode `gestor-pro-completo-v2.sql` por cima do que já foi criado.
2. Depois rode `04-auth-usuarios.sql` (do ZIP) para os logins.
3. Crie o bucket privado `emergencia`.
4. Confira as contagens do bloco final contra `relatorio-contagens.md`.

## Detalhes técnicos

- Geração novamente somente leitura sobre o banco atual: nada muda aqui, nem na Vercel, nem nas variáveis, nem no deploy.
- Constraints envolvidas em `do $$ begin ... exception when duplicate_object then null; end $$;`.
- `drop trigger if exists` antes de cada `create trigger`; `drop policy if exists` antes de cada `create policy`.
- Mesma ordem de hoje: enums → tabelas → constraints → funções → grants/RLS/políticas → 697 inserts → triggers → conferência.
- Entrega como arquivo novo (`v2`), preservando o atual para comparação.
