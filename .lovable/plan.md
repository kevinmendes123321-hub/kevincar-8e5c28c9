# Integração Utmify — pixel nas páginas públicas + vendas do Asaas

Objetivo: rastrear a origem das visitas (UTMs) nas páginas públicas e enviar automaticamente para a Utmify cada assinatura gerada (pendente) e confirmada (paga), usando a estrutura de cobrança que já existe.

## 1. Pixel nas páginas públicas

- Novo componente `UtmifyPixel` que injeta o script oficial da Utmify (pixel + captura de UTMs) apenas quando a rota atual é pública: `/inicio`, `/criar-conta`, `/plano`, `/recuperar-senha`, `/nova-senha`, `/termos`, `/privacidade`, `/acompanhar/$token`, `/confirmar/$token`.
- Não carrega em rotas da área logada (dashboard, ordens, agenda, etc.), conforme escolhido.
- O ID do pixel fica em uma constante de configuração (é um valor público, igual a qualquer pixel de marketing).

## 2. Guardar a origem da venda

- As UTMs capturadas na visita (utm_source, utm_medium, utm_campaign, utm_content, utm_term, src, sck) ficam salvas no navegador e são enviadas junto no momento da criação da conta.
- Nova coluna `utm_tracking` (jsonb) em `organizations`, preenchida na criação da conta. Contas antigas ficam com valor vazio — nenhum dado existente é alterado.
- Assim, quando a empresa assinar (mesmo dias depois), a venda é atribuída à campanha certa.

## 3. Enviar as vendas para a Utmify

Um único módulo servidor `utmify.server.ts` monta e envia o pedido para a API de pedidos da Utmify (token guardado como segredo do projeto).

Dois pontos de disparo, aproveitando o fluxo atual:

- **Pedido gerado (waiting_payment)**: quando é criada a cobrança Pix ou a assinatura no cartão (`assinatura-asaas.functions.ts` / `checkout-pix.server.ts`).
- **Pedido pago (paid)**: no webhook do Asaas já existente (`asaas-webhook.server.ts`), no mesmo ponto em que o pagamento é confirmado. Também mapeia recusa/estorno para `refused` / `refunded` quando o Asaas enviar esses eventos.

O pedido enviado usa: ID da cobrança do Asaas como identificador, plano + período (mensal/trimestral/semestral/anual) como produto, valor real cobrado, método de pagamento (pix/credit_card), dados do cliente já cadastrados (nome, e-mail, telefone, CPF/CNPJ) e as UTMs salvas na criação da conta.

Falha de rede com a Utmify nunca quebra o checkout nem o webhook: o erro é apenas registrado no log.

## 4. Detalhes técnicos

- Migração: `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS utm_tracking jsonb;` (sem mudança de RLS, sem apagar nada).
- Segredo novo: `UTMIFY_API_TOKEN` (será solicitado na implementação); pixel ID informado por você.
- Envio à Utmify em `POST https://api.utmify.com.br/api-credentials/orders` com header `x-api-token`, datas em UTC e valores em centavos, com deduplicação pelo ID da cobrança (a Utmify atualiza o mesmo pedido de pendente para pago).
- Arquivos tocados: `src/components/utmify-pixel.tsx` (novo), `src/routes/__root.tsx` (montar o pixel), `src/lib/utmify.server.ts` (novo), `src/lib/onboarding.*` (salvar UTMs), `src/lib/assinatura-asaas.functions.ts`, `src/lib/checkout-pix.server.ts`, `src/lib/asaas-webhook.server.ts`.
- Nada muda no visual, nos planos, nos preços ou nas assinaturas já contratadas.

## O que preciso de você

- ID do pixel da Utmify.
- Token da API da Utmify (será pedido em um campo seguro).
