# Meta Pixel + Conversions API (CAPI)

## O que já existe (verificado)

- Não há nenhum Meta Pixel nem CAPI no projeto hoje. O único rastreamento é a Utmify.
- `src/components/utmify-pixel.tsx` já carrega o pixel da Utmify apenas nas rotas públicas e captura UTMs — a mesma estrutura será reaproveitada para o Meta.
- Cadastro real acontece em `registrarOficina` (`src/lib/onboarding.functions.ts`), que já cria a empresa com plano de teste (3 dias).
- Checkout: cartão em `src/lib/assinatura-asaas.functions.ts` e Pix em `src/lib/checkout-pix.server.ts` — ambos já disparam a Utmify no momento da criação da cobrança.
- Pagamento confirmado: `src/lib/asaas-webhook.server.ts` já tem o ponto exato onde a Utmify recebe `paid` (linhas ~467 e ~585). O Purchase da Meta será enviado exatamente nesse mesmo ponto, nunca em tela de sucesso.
- `dadosUtmifyDaOrg` já busca nome, e-mail, telefone, documento e IP da empresa — os mesmos dados serão usados na correspondência da Meta.

Nada disso muda de comportamento: apenas ganham uma chamada extra de rastreamento, isolada e com falha silenciosa.

## Eventos e onde disparam

| Evento | Origem | Ponto de disparo |
|---|---|---|
| PageView | Pixel | Todas as páginas públicas (mesma lista da Utmify) |
| ViewContent | Pixel | `/inicio` e página de vendas (`/` deslogado) |
| CompleteRegistration | Pixel + CAPI | Sucesso real de `registrarOficina` |
| StartTrial | Pixel + CAPI | Mesmo sucesso do cadastro (o teste é ativado ali) |
| InitiateCheckout | Pixel + CAPI | Criação real da cobrança (Pix e cartão) |
| Purchase | Somente CAPI | Webhook do Asaas, no ponto de pagamento confirmado |

Purchase envia `value` (valor real cobrado), `currency: BRL`, plano e período (mensal/trimestral/semestral/anual) como `content_name`/`content_ids`.

## Deduplicação

Cada evento com dupla origem recebe um `event_id` único gerado no navegador e enviado junto à server function; Pixel e CAPI usam o mesmo `event_id` e o mesmo `event_name`. Purchase é só CAPI (não existe navegador no webhook), com `event_id` derivado do ID da cobrança do Asaas — o que também impede duplicidade em reenvios do webhook.

## Dados de correspondência

CAPI envia apenas: e-mail, telefone, nome, CPF/CNPJ (todos normalizados e com hash SHA-256), mais IP, user agent, `fbp` e `fbc` em texto puro (exigido pela Meta). Nenhuma senha, token, dado de cartão ou informação sensível.

## Segurança

- `META_PIXEL_ID` é público (constante/variável VITE, igual à Utmify).
- `META_CAPI_ACCESS_TOKEN` fica exclusivamente como secret do backend, lido dentro do handler. Nunca no bundle, no repositório ou em arquivo público.

## Arquivos alterados

Novos:
- `src/lib/meta-pixel.ts` — config pública, rotas, geração de `event_id`, leitura de `fbp`/`fbc`.
- `src/components/meta-pixel.tsx` — carrega o Pixel nas rotas públicas e dispara PageView/ViewContent.
- `src/lib/meta-capi.server.ts` — envio à Graph API (hash, timeout curto, falha silenciosa e logada).
- `src/lib/meta-capi.functions.ts` — server fn pública usada pelo navegador para os eventos com dedupe.

Alterados (adição pontual, sem mudar lógica):
- `src/routes/__root.tsx` — montar `<MetaPixel />` junto do `<UtmifyPixel />`.
- `src/lib/onboarding.functions.ts` — CompleteRegistration + StartTrial após o cadastro concluído.
- `src/lib/assinatura-asaas.functions.ts` e `src/lib/checkout-pix.server.ts` — InitiateCheckout no mesmo ponto onde a Utmify já é chamada.
- `src/lib/asaas-webhook.server.ts` — Purchase no mesmo ponto do `paid` da Utmify.

Sem migração de banco, sem RLS, sem alteração em assinaturas, teste grátis, checkout, Asaas, permissões ou autenticação.

## O que preciso de você

- ID do Meta Pixel.
- Access Token da Conversions API (será pedido em campo seguro na implementação).
- Opcional: código de teste (`test_event_code`) se quiser validar no Gerenciador de Eventos antes de valer para produção.
