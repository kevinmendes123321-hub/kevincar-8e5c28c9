# Corrigir produção desatualizada e login no domínio

## Diagnóstico confirmado

- O login da conta funciona no preview: o backend registrou autenticação por senha com sucesso.
- `meugestorpro.com` e `www.meugestorpro.com` estão entregando bundles diferentes; portanto, não estão na mesma implantação.
- O domínio sem `www` está atrás da Cloudflare e contém a chave pública esperada deste projeto.
- O domínio com `www` está na Vercel e contém uma chave pública diferente, embora a URL do backend corresponda ao projeto correto. A tela atual transforma qualquer erro de autenticação em “E-mail ou senha inválidos”, ocultando a causa real.
- O cliente atual lê `VITE_SUPABASE_PUBLISHABLE_KEY`, não `VITE_SUPABASE_ANON_KEY`. O servidor lê `SUPABASE_PUBLISHABLE_KEY`.
- O código atual está no commit `4bf93150`; o remoto configurado no checkout é o repositório interno da Lovable, não um remoto GitHub visível para a Vercel.

## Plano de correção

1. **Preservar dados e autenticação**
   - Não alterar usuários, senhas, organizações, assinaturas, tabelas ou políticas RLS.
   - Confirmar novamente, somente por leitura, que a conta continua existente e autenticando no backend correto.

2. **Corrigir as variáveis da Vercel**
   - Configurar em Production e Preview:
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_PUBLISHABLE_KEY`
     - `SUPABASE_URL`
     - `SUPABASE_PUBLISHABLE_KEY`
   - Usar exatamente os valores do backend conectado a este projeto.
   - Remover ou corrigir variáveis antigas/conflitantes, especialmente uma chave pública de outro projeto. Nunca expor chave administrativa no frontend.

3. **Sincronizar o código publicado**
   - Garantir que a Vercel esteja ligada ao repositório GitHub que contém o código atual da Lovable e à branch principal correta.
   - Gerar um novo deploy sem reutilizar o cache de build antigo.
   - Manter ambos os hostnames no mesmo projeto/deployment e definir um domínio canônico com redirecionamento do outro.

4. **Melhorar o diagnóstico de login no código**
   - Manter mensagem genérica para credenciais realmente inválidas.
   - Diferenciar falha de configuração/chave/backend de credenciais incorretas, sem revelar detalhes sensíveis ao usuário.

5. **Validar ponta a ponta**
   - Comparar os bundles servidos por `meugestorpro.com` e `www.meugestorpro.com` e confirmar que passam a ser a mesma versão.
   - Testar login no domínio canônico com uma sessão limpa.
   - Confirmar carregamento da organização correta, dashboard e Ordens de Serviço.
   - Confirmar que o preview continua funcionando e que nenhuma alteração de banco foi executada.

## Critério de parada

Se o repositório GitHub ainda não estiver conectado à Vercel ou se as variáveis de produção não puderem ser corrigidas com segurança, parar antes de qualquer alteração no backend e indicar exatamente a ação manual pendente.
