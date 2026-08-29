# Onde www.meugestorpro.com está hospedado hoje

Verificação feita agora (checagem de DNS do domínio):

| Registro | Esperado pela Lovable | Observado hoje |
|---|---|---|
| A `www.meugestorpro.com` | `185.158.133.1` | `216.198.79.65`, `64.29.17.65` (Vercel) |
| TXT `_lovable.www...` | valor de verificação | correto |

Ou seja: **o domínio www.meugestorpro.com está sendo servido pela Vercel, não pela Lovable.** Na Lovable ele aparece como "drifted" há ~45 min. O projeto está publicado na Lovable, mas em `kevincar.lovable.app`.

## O que isso significa na prática

- As correções de código feitas aqui (domínio oficial, sitemap, robots, sidebar com e-mail) só chegam a `www.meugestorpro.com` quando houver **um novo deploy na Vercel** a partir do repositório atualizado.
- As correções de **dados** (assinaturas reativadas, organização restaurada) já valem em qualquer domínio, porque o banco é o mesmo.
- O Turnstile e o webhook do Asaas apontam para o host que estiver servindo o domínio — hoje, a Vercel.

## Decisão que você precisa tomar

Escolha **um** host para o domínio:

**Opção A — manter na Vercel**
- Não mexer no DNS.
- Fazer um novo deploy na Vercel com o código atual.
- Conferir na Vercel as variáveis de servidor: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_URL=https://www.meugestorpro.com`, `ASAAS_ENV`, `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN`.

**Opção B — trazer para a Lovable**
- No seu provedor de DNS, trocar os registros A de `www` e `@` para `185.158.133.1` (removendo os IPs da Vercel).
- Manter o TXT `_lovable` como está (já correto).
- Publicar na Lovable e marcar `www.meugestorpro.com` como Primary; `meugestorpro.com` redireciona para o www.
- Atualizar no Asaas o webhook para `https://www.meugestorpro.com/api/public/asaas-webhook`.
- Autorizar `www.meugestorpro.com` e `meugestorpro.com` no widget do Cloudflare Turnstile.

## O que eu faço depois da sua escolha

- Opção A: nada de código; só a lista de conferência das variáveis e a validação do site após seu deploy.
- Opção B: publico na Lovable e, assim que o DNS propagar, testo home, login, criação de conta, recuperação de senha, `/plano`, checkout, redirecionamento sem-www → www, `/sitemap.xml`, `/robots.txt` e a resposta 401 do webhook sem token.

Nada de banco, RLS, assinaturas, preços, tokens ou chaves será alterado em nenhuma das opções.
