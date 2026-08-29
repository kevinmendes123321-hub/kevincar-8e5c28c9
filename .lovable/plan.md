# Manter o domínio na Vercel e sincronizar com a versão atual

## O que está acontecendo

O banco está correto: **Meu Negócio** e **Kevin car** estão com assinatura `ativa`, plano `premium`, válidas até **28/09/2026**. Nenhuma está vencida de verdade.

O problema é de publicação. O preview da Lovable serve o código atual; `meugestorpro.com` e `www.meugestorpro.com` são servidos pela Vercel a partir de um código antigo, e o bundle do `www` traz uma chave pública diferente da deste backend. Por isso lá aparece "assinatura vencida", dashboard zerado e "Sem empresa ativa".

Enquanto a Vercel não construir o código atual com as variáveis certas, nada que eu alterar aqui vai aparecer no domínio.

## Passos (feitos por você, nos painéis)

### 1. Ligar este projeto ao GitHub
No editor da Lovable: **+ → GitHub → Connect project**, autorizar e criar o repositório. Hoje o projeto não tem repositório GitHub conectado, então a Vercel está construindo um código antigo de outra origem.

### 2. Apontar a Vercel para esse repositório
Em Project Settings → Git da Vercel, conectar o repositório recém-criado e definir a branch `main` como produção.

### 3. Conferir as variáveis (Production e Preview)

| Variável | Valor |
|---|---|
| `VITE_SUPABASE_URL` | `https://dmzlqikfqlclsrtgovok.supabase.co` |
| `SUPABASE_URL` | `https://dmzlqikfqlclsrtgovok.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_9TmYek4YUeN2DiCJGkshSQ_nZn2NdiT` |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_9TmYek4YUeN2DiCJGkshSQ_nZn2NdiT` |

Remover qualquer `VITE_SUPABASE_ANON_KEY` — o app não lê essa variável. Os segredos de servidor (Asaas, Resend, Meta, Turnstile) também precisam existir na Vercel para checkout, e-mails e webhooks funcionarem.

### 4. Redeploy sem cache
Deployments → ⋯ → Redeploy, **desmarcando** "Use existing build cache". Os valores `VITE_*` são fixados no momento do build; sem rebuild a chave antiga continua no bundle.

### 5. Unificar raiz e www
Garantir que `meugestorpro.com` e `www.meugestorpro.com` estejam no mesmo projeto/implantação da Vercel, com um deles como principal e o outro redirecionando. Hoje eles servem bundles diferentes.

### 6. Reapontar integrações
- Webhook Asaas: `https://www.meugestorpro.com/api/public/asaas-webhook`
- Turnstile: autorizar `meugestorpro.com` e `www.meugestorpro.com`

## O que eu faço aqui

- Criar `.env.example` documentando exatamente as variáveis que o app lê (nenhum segredo, só nomes e o formato), para conferência na Vercel.
- Depois do seu redeploy, verificar externamente se os dois endereços servem a mesma versão e a chave correta, e reportar as evidências.

## O que não será alterado

Banco de dados, RLS, isolamento entre empresas, assinaturas, valores, tokens e chaves permanecem intactos. Nenhuma organização será arquivada, reativada ou alterada.

## Detalhes técnicos verificados

- `subscriptions`: Meu Negócio (`premium/ativa`, venc. 2026-09-28), Kevin car (`premium/ativa`, venc. 2026-09-28), Kauã Elétrica (`teste` até 2026-09-01).
- Ambas as contas têm vínculo `owner` ativo em `organization_members`.
- Navegador lê `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`; servidor lê `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY`. Não existe leitura de `*_ANON_KEY` no código.
- Não existe `vercel.json` no projeto; o build padrão do framework é usado.
