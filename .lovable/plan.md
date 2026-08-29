# Copiar o banco atual para o Supabase novo (São Paulo)

Objetivo: gerar o pacote completo para copiar o Gestor Pro do banco atual para o projeto `bavkxspszsrwxqiohhlec`, incluindo schema, funções, triggers, RLS, políticas, usuários com os mesmos IDs e senhas, dados de todas as tabelas e arquivos do Storage.

**Nesta etapa nada é alterado**: nem o banco atual, nem a Vercel, nem variáveis de ambiente, nem deploy. Só a geração do pacote, o passo a passo e as consultas de conferência. A troca de variáveis (etapa 5) e o redeploy ficam para depois, com sua autorização.

## Aviso importante

O preview aqui dentro da Lovable continuará ligado ao banco atual — não é possível desligar isso. Depois da virada, o site em produção usa o Supabase novo e o preview vira ambiente de teste com dados separados.

Nada é apagado do banco atual: a migração é uma cópia. O banco de hoje fica intacto como reserva.


## Etapas

### 1. Projeto novo — já existe
`bavkxspszsrwxqiohhlec`, região São Paulo, ainda sem uso: confirmei que nenhum dos endereços em produção carrega esse projeto (hoje ambos usam o backend atual). Nada a criar aqui. A service role e a senha do banco ficam só com você — não vão para o chat, para o código nem para o GitHub.


### 2. Eu gero o pacote de migração
Um ZIP para download com:
- `01-schema.sql` — tipos (enums), 30 tabelas, chaves, índices e constraints;
- `02-funcoes-triggers.sql` — as 34 funções e todos os triggers atuais;
- `03-grants-rls.sql` — RLS e todas as políticas, incluindo isolamento por empresa e super-admin;
- `04-auth-usuarios.sql` — usuários de autenticação com o mesmo `id`, e-mail e senha (hash preservado, ninguém precisa trocar de senha);
- `dados/` — um CSV por tabela, com a contagem conferida contra o banco atual;
- `05-importar.sql` — importa os CSVs na ordem correta de dependências;
- `06-conferencia.sql` — compara contagem por tabela e por organização antes/depois;
- `LEIA-ME.md` — passo a passo no SQL Editor do Supabase novo.

### 3. O que você executa manualmente no Supabase novo

Tudo no painel do projeto `bavkxspszsrwxqiohhlec`, nesta ordem, colando o conteúdo de cada arquivo no **SQL Editor** e clicando em Run:

1. `01-schema.sql` — cria enums e as 30 tabelas.
2. `02-funcoes-triggers.sql` — cria as 34 funções e os triggers.
3. `03-grants-rls.sql` — liga RLS e cria todas as políticas.
4. `04-auth-usuarios.sql` — insere os usuários em `auth.users` e `auth.identities`.
5. Importar os dados: no SQL Editor não dá para usar `\copy`. Duas opções, ambas descritas no LEIA-ME:
   - **Table Editor → Import data from CSV**, tabela por tabela, na ordem do arquivo `05-importar.sql`; ou
   - `psql` na sua máquina com a senha do banco (mais rápido: roda o `05-importar.sql` inteiro de uma vez).
6. `06-conferencia.sql` — roda no banco novo e me devolve o resultado; eu comparo com as contagens do banco atual.
7. Storage → New bucket → `emergencia`, privado. Depois eu rodo a cópia dos arquivos com as chaves que ficam só com você (você as informa por um canal seguro, nunca no chat) ou você usa o script de cópia local que vai no pacote.
8. Authentication → URL Configuration: Site URL e Redirect URLs com `https://www.meugestorpro.com` e `https://meugestorpro.com`; Providers: e-mail/senha ativo.

### 4. Arquivos do Storage
O bucket privado `emergencia` é recriado com as mesmas políticas (o SQL das políticas vai no `03-grants-rls.sql`). O pacote inclui um script Node de cópia dos arquivos que lê as chaves de variáveis de ambiente locais — nenhuma chave dentro do arquivo.


### 5. Trocar as variáveis na Vercel — só depois da sua autorização
Em Production e Preview, apontando para `https://bavkxspszsrwxqiohhlec.supabase.co`:


| Variável | Origem |
|---|---|
| `VITE_SUPABASE_URL` / `SUPABASE_URL` | URL do projeto novo |
| `VITE_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_PUBLISHABLE_KEY` | chave publicável do projeto novo |
| `SUPABASE_SERVICE_ROLE_KEY` | service role do projeto novo (só servidor) |

Os demais segredos (Asaas, Resend, Meta, Turnstile, Utmify, `APP_URL`) permanecem os mesmos. Redeploy sem cache — os valores `VITE_*` só entram no bundle em build novo.

### 6. Ajustes de autenticação no projeto novo
No painel do Supabase novo: Site URL e Redirect URLs com `https://www.meugestorpro.com` e `https://meugestorpro.com`, e-mail/senha ativo, confirmação de e-mail com a mesma configuração de hoje, e templates de e-mail (o app já envia pelo Resend).

### 7. Conferência final
Login das duas contas, painel de assinantes, contagem de OS por empresa (Kevin car e Meu Negócio), assinaturas premium ativas até 28/09/2026, Kauã Elétrica em teste, isolamento entre empresas, checkout e webhook do Asaas respondendo no domínio.

## O que não muda

Nenhum registro é apagado, movido, deduplicado ou tem `organization_id` alterado. Preços, regras de negócio, RLS e isolamento seguem idênticos. Nenhuma alteração no banco atual.

## Detalhes técnicos

- Exportação por `COPY ... TO STDOUT WITH CSV HEADER`, colunas explícitas, omitindo as colunas geradas `cnpj_digitos` e `cpf_digitos`.
- Usuários de `auth.users` copiados com `id`, `email`, `encrypted_password`, `email_confirmed_at` e metadados — os `user_id` em `organization_members`, `app_roles` e `funcionarios` continuam válidos.
- As 67 migrations em `supabase/migrations/` não são reaplicadas uma a uma: o schema é gerado a partir do estado atual do banco, evitando falhas de migrations históricas.
- Ordem de importação respeitando FKs: `organizations` → `subscriptions`/`plan_features`/`role_permissions` → `clientes`/`funcionarios`/`produtos`/`servicos_catalogo`/`veiculos` → `lancamentos` → `lancamento_itens`/`estoque_movimentacoes`/`os_anexos` → `agendamentos` e demais.
- Nenhuma chave secreta aparece no chat nem no repositório; service role e senha do banco vão direto por você para a Vercel.

## Ressalva honesta

Não tenho acesso ao painel do seu Supabase novo nem ao da Vercel: criar o projeto, rodar os scripts e cadastrar as variáveis são passos manuais seus. Meu papel é gerar o pacote correto, validar as contagens e conferir o resultado depois.
