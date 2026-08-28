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

Purchase envia `value` (valor real recebido), `currency: BRL`, plano e período (mensal/trimestral/semestral/anual) em `content_name`/`content_ids`, e o identificador da cobrança do Asaas em `order_id`.

## Deduplicação

CompleteRegistration, StartTrial e InitiateCheckout: o `event_id` é gerado **uma única vez no navegador** e enviado até a server function. Pixel e CAPI recebem exatamente o mesmo `event_name` e o mesmo `event_id`. O backend nunca gera `event_id` novo para esses eventos, e cada evento tem o seu próprio.

Purchase é só CAPI (não existe navegador no webhook), com `event_id` determinístico derivado do ID da cobrança/pagamento do Asaas — impedindo duplicidade em reenvios do webhook. Nunca é disparado por página de sucesso ou retorno de checkout.

## Dados de correspondência

CAPI envia apenas: e-mail, telefone e nome (normalizados e com hash SHA-256), `external_id` = ID interno da organização (também com hash), mais IP, user agent, `fbp` e `fbc` em texto puro (formato exigido pela Meta).

**CPF/CNPJ nunca são enviados à Meta**, nem com hash. Nenhuma senha, token, dado de cartão ou informação sensível.

## Segurança

- `META_PIXEL_ID` é público (constante/variável VITE, igual à Utmify).
- `META_CAPI_ACCESS_TOKEN` fica exclusivamente como secret do backend, lido dentro do handler. Nunca em variável `VITE_`, nunca no bundle, no repositório, em arquivo público, nem retornado em qualquer resposta da API.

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
- Código de teste (`test_event_code`) do Gerenciador de Eventos: a validação será feita com ele antes de considerar a integração concluída.

Ao final eu informo: eventos recebidos pelo Pixel, eventos recebidos pela CAPI, quais foram deduplicados, se `fbp`/`fbc` estão chegando quando disponíveis, e a confirmação de que o Purchase só sai após pagamento confirmado.
