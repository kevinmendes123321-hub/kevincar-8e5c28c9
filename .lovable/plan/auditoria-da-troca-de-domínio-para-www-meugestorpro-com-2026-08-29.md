# Auditoria da troca de domínio para www.meugestorpro.com

Auditoria feita antes de qualquer alteração. Abaixo está o que foi encontrado no código, o que está correto, o que precisa mudar e o que só você pode configurar nos painéis externos.

## O que já está correto

- **Auth (login, cadastro, recuperar senha)**: nenhum domínio fixo no código. `src/routes/recuperar-senha.tsx:52` usa `window.location.origin`, ou seja, acompanha o domínio de onde o usuário acessou.
- **Links de OS e agenda**: `src/routes/ordens.tsx:907,959` e `src/routes/agenda.tsx:484,491` também usam `window.location.origin`.
- **Convites e troca de senha por convite**: `src/lib/convites.functions.ts:66-69` lê a variável `APP_URL` — nada fixo no código, basta a variável estar certa.
- **Asaas**: `src/lib/asaas.server.ts` só chama as URLs oficiais da API (produção/sandbox); não há URL de retorno com domínio antigo.
- **Meta Pixel/CAPI e UTMify**: `event_source_url` vem da URL real da página; a UTMify usa só o endpoint oficial dela. Nenhum domínio antigo.
- **PWA**: `public/manifest.webmanifest` usa `start_url: "/?app=1"` e `scope: "/"` (relativos, funcionam em qualquer domínio). Ícones e service worker também são relativos.
- **CORS/CSP/cookies**: não existe lista de domínios permitidos no projeto.
- **Domínios na Lovable**: `meugestorpro.com` e `www.meugestorpro.com` estão ambos ativos e o projeto está publicado.

## Problemas encontrados (domínio antigo fixado no código)

| Arquivo | Linha | Valor atual | Impacto |
|---|---|---|---|
| `src/lib/marca.ts` | 20 | `siteUrl: "https://kevincar.lovable.app"` | Alimenta **todos** os canonical, `og:url` e o JSON-LD das páginas públicas — hoje o Google recebe o domínio antigo |
| `src/routes/sitemap[.]xml.ts` | 4 | `BASE_URL = "https://xn--gestorpr-d5a.com"` | O sitemap publica URLs de um domínio que não é o oficial |
| `public/robots.txt` | 16 | `Sitemap: https://xn--gestorpr-d5a.com/sitemap.xml` | Aponta o sitemap para o domínio errado |
| `README.md` | 65 | `https://kevincar.lovable.app` | Só documentação |

Nada de banco, RLS, cobrança ou segredos está envolvido nesses arquivos.

## Ponto de atenção: o endereço do webhook

Você citou `https://www.meugestorpro.com/api/asaas-webhook`, mas a rota existente no projeto é
`/api/public/asaas-webhook` (`src/routes/api/public/asaas-webhook.ts`). Ela aceita **POST**, valida o
cabeçalho `asaas-access-token` contra `ASAAS_WEBHOOK_TOKEN` com comparação de tempo constante e
responde 401 quando não bate. O prefixo `/api/public/` é obrigatório para que o Asaas consiga
chamar sem autenticação de site.

Ou seja: o endereço correto a cadastrar no Asaas é
**`https://www.meugestorpro.com/api/public/asaas-webhook`**.
Se você preferir manter exatamente `/api/asaas-webhook`, diga — eu crio um alias nesse caminho com a
mesma validação de token, sem tocar no token nem na lógica de cobrança.

## O que será alterado (só domínio, nada de regra de negócio)

1. `src/lib/marca.ts`: `siteUrl` passa a `https://www.meugestorpro.com`.
2. `src/routes/sitemap[.]xml.ts`: `BASE_URL` passa a usar `MARCA.siteUrl`, para nunca mais divergir.
3. `public/robots.txt`: linha do sitemap apontando para `https://www.meugestorpro.com/sitemap.xml`.
4. `README.md`: link do app atualizado.

Nada mais é tocado: banco, RLS, assinaturas, preços, tokens, chaves, checkout e templates de e-mail ficam iguais.

## Configurações externas que você precisa fazer (não consigo alterar)

1. **Lovable → Project Settings → Domains**: marcar `www.meugestorpro.com` como **Primary**. É isso que faz `meugestorpro.com` redirecionar para o www sem loop. Hoje os dois estão ativos e nenhum aparece como primário.
2. **Vercel** (se o deploy da Vercel continuar ativo): variável `APP_URL` = `https://www.meugestorpro.com` em Production. É ela que monta os links de convite e de definição de senha.
3. **Supabase Auth → URL Configuration**: `Site URL` = `https://www.meugestorpro.com`; em `Redirect URLs`, acrescentar `https://www.meugestorpro.com/**` e `https://meugestorpro.com/**`, **mantendo** os endereços antigos da Vercel/Lovable como alternativa, conforme você pediu.
4. **Asaas → Webhooks**: URL = `https://www.meugestorpro.com/api/public/asaas-webhook`, token igual ao `ASAAS_WEBHOOK_TOKEN` já existente (não será alterado).
5. **Resend**: o remetente hoje é `nao-responda@xn--gestorpr-d5a.com` (`src/lib/email/resend.server.ts:9`). Se quiser enviar por `meugestorpro.com`, esse domínio precisa ser verificado no Resend primeiro — só então faz sentido trocar no código. Me avise se quer que eu troque depois da verificação.
6. **Meta e UTMify**: nada obrigatório; se houver domínio verificado/allowlist no Gerenciador de Eventos, acrescente `meugestorpro.com`.

## Testes que farei depois das alterações

Com navegador automatizado, no domínio publicado:

- página inicial, `/inicio`, login, criação de conta, esqueci minha senha;
- rota protegida (confirmando o bloqueio/redirecionamento correto);
- `/plano` e o checkout (sem pagamento real);
- `curl` em `https://meugestorpro.com` para verificar o redirecionamento ao www e ausência de loop;
- `curl` POST em `/api/public/asaas-webhook` sem token válido, esperando 401 (prova de que a rota existe e valida o token) — nenhum pagamento simulado;
- conferência de `canonical`, `og:url`, `/sitemap.xml`, `/robots.txt` e `/manifest.webmanifest` já com o novo domínio.

O relatório final virá separado em: configurações corretas, problemas, alterações feitas, pendências externas e resultados dos testes com as evidências.
