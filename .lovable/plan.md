# Sincronizar meugestorpro.com com a versão atual

## O que está acontecendo

O banco está correto: **Meu Negócio** e **Kevin car** estão com assinatura `ativa`, plano `premium`, válidas até **28/09/2026**. Nenhuma das duas está vencida de verdade.

O problema é de publicação: o preview da Lovable serve o código atual, mas `meugestorpro.com` e `www.meugestorpro.com` são servidos por outra hospedagem (Vercel/Cloudflare) a partir de um código antigo. Por isso a tela lá mostra assinatura vencida, dashboard vazio e "Sem empresa ativa" — é uma versão anterior do app, com chave pública diferente da deste backend.

Enquanto o domínio apontar para essa hospedagem antiga, nada que eu alterar aqui vai aparecer lá.

## Caminho recomendado: servir o domínio pela Lovable

1. Publicar o projeto pela Lovable (versão atual, já validada no preview).
2. Reconectar `meugestorpro.com` e `www.meugestorpro.com` na Lovable — hoje o domínio está marcado como "drifted" porque o DNS aponta para outra hospedagem.
3. Ajustar o DNS no seu provedor para os registros que a Lovable mostrar, e definir um domínio principal (o outro passa a redirecionar).
4. Depois da propagação, conferir que os dois endereços servem a mesma versão do preview e que o login e o dashboard funcionam nas duas contas.
5. Reapontar no Asaas o webhook para `https://www.meugestorpro.com/api/public/asaas-webhook` e autorizar os dois hostnames no Turnstile.

Vantagem: uma única origem publicando, sem variáveis de ambiente duplicadas e sem repositório intermediário desatualizado.

## Caminho alternativo: continuar na Vercel

Se preferir manter a hospedagem atual, é necessário (fora daqui, no painel):

- conectar este projeto ao GitHub e apontar a Vercel para esse repositório;
- configurar em Production e Preview: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` com os valores deste backend;
- fazer redeploy sem cache;
- garantir que a raiz e o `www` fiquem na mesma implantação.

Sem esses passos o domínio continua servindo a versão antiga, independentemente do que eu alterar no código.

## O que não será alterado

Banco de dados, RLS, isolamento entre empresas, assinaturas, valores, tokens e chaves permanecem intactos. Nenhuma organização será arquivada, reativada ou alterada.

## Detalhes técnicos verificados

- `subscriptions`: Meu Negócio (`premium/ativa`, vencimento 2026-09-28), Kevin car (`premium/ativa`, vencimento 2026-09-28), Kauã Elétrica (`teste` até 2026-09-01).
- Ambas as contas têm vínculo `owner` ativo em `organization_members`.
- Variáveis lidas pelo app: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (navegador) e `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (servidor). Valores `VITE_*` são fixados no momento do build.
