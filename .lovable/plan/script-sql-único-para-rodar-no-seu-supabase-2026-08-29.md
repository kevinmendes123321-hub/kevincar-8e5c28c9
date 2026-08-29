# Script SQL único para rodar no seu Supabase

Você já tem o pacote em ZIP (arquivos separados + CSVs). Agora quer **um único arquivo SQL** que possa colar no SQL Editor do Supabase novo e rodar de uma vez, já com os dados das empresas.

## O que será gerado

Um arquivo `gestor-pro-completo.sql` contendo, nesta ordem:

1. Os 4 tipos (enums): `app_role`, `org_member_role`, `plan_tier`, `subscription_status`.
2. As 31 tabelas com todas as colunas, defaults, chaves primárias, chaves estrangeiras, checks e os 42 índices.
3. As 34 funções e os 39 triggers atuais.
4. Os GRANTs (63) e o RLS ligado nas 31 tabelas, com as 75 políticas.
5. **Os dados**, como comandos `INSERT` literais (não CSV), na ordem correta de dependências — 697 registros de todas as tabelas, incluindo empresas, assinaturas, clientes, veículos, ordens de serviço, itens, produtos, funcionários e configurações.
6. Ao final, um bloco de conferência que mostra a contagem por tabela para você comparar com o relatório de origem.

Os usuários de login (`auth.users` / `auth.identities`, com os hashes de senha) continuam em **arquivo separado**, porque contêm dado sensível e gravam em outro schema. Ele já está no pacote como `04-auth-usuarios.sql` e deve ser rodado depois do arquivo principal.

## Como você vai usar

1. Abrir o SQL Editor do projeto novo em São Paulo.
2. Colar e rodar `gestor-pro-completo.sql`.
3. Rodar `04-auth-usuarios.sql` (do ZIP) para trazer os logins com as mesmas senhas.
4. Criar o bucket privado `emergencia` em Storage (hoje está vazio, nada a copiar).
5. Conferir as contagens exibidas no final e comparar com `relatorio-contagens.md`.

## Detalhes técnicos

- Geração 100% somente leitura sobre o banco atual: nada é alterado aqui, nem na Vercel, nem nas variáveis, nem no deploy.
- Colunas explícitas em todos os `INSERT`; valores escapados corretamente (texto, JSONB, timestamps, nulos, arrays).
- Colunas geradas (`cnpj_digitos`, `cpf_digitos`) são omitidas dos inserts.
- Inserts em lotes, com `ON CONFLICT DO NOTHING`, para o script poder ser re-executado sem duplicar.
- Ordem de inserção calculada pelas chaves estrangeiras: `organizations` → planos/permissões/assinaturas → clientes/funcionários/produtos/serviços/veículos → lançamentos → itens/movimentações/anexos → agendamentos e demais.
- Triggers de `set_org_id`/numeração são criados **depois** da carga de dados, para não reescreverem valores durante o import.
- Entrega: arquivo `.sql` para download, com nome e tamanho informados, mais a validação de que a contagem por tabela bate com a origem.

## Ressalva

O arquivo terá alguns megabytes de texto; se o SQL Editor reclamar do tamanho ao colar, o mesmo arquivo pode ser rodado por `psql` na sua máquina em um comando só.
