# Corrigir erro de login em produção após a migração

## Causa confirmada

O endereço do banco configurado na Vercel tem um caractere a mais. Verificações feitas agora:

- O site em `www.meugestorpro.com` está publicado apontando para `https://bavkxspszsrwxqiohhlec.supabase.co`.
- Esse endereço **não existe** (a conexão falha antes de qualquer resposta).
- A chave pública embutida no mesmo site pertence ao projeto `bavkxspzsrwxqiohhlec` (sem o segundo `s`).
- Esse endereço responde normalmente.

Ou seja: a chave está certa, a URL está errada por um caractere. Como o navegador não consegue nem alcançar o servidor, o app mostra corretamente "Sem conexão com o servidor".

Verificação adicional: não existe nenhum endereço fixo do backend antigo no código. O cliente lê apenas variáveis de ambiente (`VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY`, com queda para `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` no servidor). O `.env` do preview aponta para o backend antigo porque é gerado automaticamente pela Lovable e só vale aqui dentro.

Também confirmei que `meugestorpro.com` (sem www) está sendo servido por outra hospedagem, com uma versão diferente do site — os dois endereços não estão na mesma publicação.

## O que precisa ser feito (por você, no painel da Vercel)

1. Corrigir as variáveis, em Production e Preview, usando o ref **`bavkxspzsrwxqiohhlec`**:
   - `VITE_SUPABASE_URL` = `https://bavkxspzsrwxqiohhlec.supabase.co`
   - `SUPABASE_URL` = mesmo valor
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = chave anon do projeto novo
   - `SUPABASE_PUBLISHABLE_KEY` = mesma chave anon
   - `SUPABASE_SERVICE_ROLE_KEY` = chave service_role do projeto novo (nunca com prefixo `VITE_`)
2. Remover variáveis antigas/conflitantes, principalmente qualquer `VITE_SUPABASE_ANON_KEY` (o app não lê esse nome) e qualquer valor com o ref antigo.
3. Refazer o deploy **sem reaproveitar cache** — as variáveis `VITE_` são gravadas dentro do arquivo do site na hora do build, então mudar a variável sem novo build não tem efeito.
4. No Supabase novo, conferir em URLs de autenticação: Site URL `https://www.meugestorpro.com` e redirects para os dois endereços (com e sem www).
5. Colocar `meugestorpro.com` e `www.meugestorpro.com` na mesma publicação, com um deles redirecionando para o outro, para não ficarem duas versões diferentes do site no ar.

## Ajuste opcional no código

Se quiser, posso melhorar a mensagem de erro para distinguir "endereço do servidor inválido/inalcançável" de "internet do usuário caiu", incluindo uma dica clara de configuração para o administrador. É uma mudança pequena e só na tela de login — nada de banco, RLS ou assinaturas.

## O que não será alterado

Banco de dados, dados, RLS, usuários, assinaturas, Asaas, Meta CAPI e o backend do preview permanecem como estão.
