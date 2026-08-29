# Dados em INSERT puro para colar no SQL Editor

Você está rodando tudo pelo navegador, então o `\copy` do `05-importar.sql` não serve — ele só funciona no `psql`. Vou gerar um arquivo com os dados em `INSERT INTO ... VALUES (...)`.

## O que será gerado

Um arquivo novo, `05-importar-inserts.sql`, com:

- Todos os registros de todas as tabelas do banco atual, como `INSERT` literais (sem CSV, sem `\copy`).
- Colunas explícitas em cada `INSERT`, omitindo as colunas calculadas pelo próprio banco (`cnpj_digitos`, `cpf_digitos`).
- Ordem respeitando as dependências entre tabelas: empresas → planos/permissões/assinaturas → clientes/funcionários/produtos/serviços/veículos → ordens de serviço → itens/movimentações/anexos → agendamentos e o restante.
- `ON CONFLICT DO NOTHING` em todos eles, para você poder rodar de novo sem duplicar nada.
- Um bloco final de conferência mostrando a contagem por tabela, para comparar com o relatório de origem.

Se o arquivo ficar grande demais para colar de uma vez, também entrego dividido em partes numeradas, na ordem de execução.

## Sobre os arquivos de Storage

Conferido no banco atual: existe apenas o bucket `emergencia`, privado, e ele está **vazio** — nenhum arquivo para transferir. A tabela de anexos de OS também não tem registros. Então, no Supabase novo, basta criar o bucket:

Storage → New bucket → nome `emergencia` → deixar como privado (não marcar "Public bucket").

As políticas de acesso desse bucket já estão no arquivo de RLS que você rodou. Não há upload manual a fazer.

## Ordem final de execução no SQL Editor

1. Estrutura + funções + RLS (o que você já rodou).
2. `05-importar-inserts.sql` (o novo arquivo).
3. `04-auth-usuarios.sql` (logins com as mesmas senhas).
4. Criar o bucket `emergencia` privado.
5. Conferir as contagens exibidas no final.

## Garantias

Geração 100% somente leitura sobre o banco atual. Nada é alterado no banco atual, no Supabase novo, nas variáveis da Vercel ou no deploy. Nenhuma chave secreta entra no arquivo.
