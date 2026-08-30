# Cadastro curto + dados de cobrança só na assinatura

## Novo fluxo

```text
Nome + WhatsApp + E-mail + Senha  →  "Começar meu teste grátis"
        ↓ (etapa curta: nome da empresa + segmento)
Gestor Pro com 3 dias grátis  →  Meu Plano  →  escolher plano
        ↓ Dados de cobrança (só o que faltar)
Pix ou Cartão  →  pagamento  →  assinatura ativa
```

## 1. Criar conta (`src/routes/criar-conta.tsx`)

- Etapa 1: nome completo, WhatsApp, e-mail, senha (+ confirmação e Turnstile como hoje). Botão passa a ser **"Começar meu teste grátis"**, com o texto **"3 dias grátis • Sem cartão"** logo abaixo.
- Etapa 2 (curta): nome da empresa + segmento — necessária para criar a organização.
- Removidos do cadastro: CPF/CNPJ, CEP, endereço, número, complemento, bairro, cidade, UF. As colunas continuam no banco e as contas antigas seguem intactas.
- Passa de 3 etapas para 2. O Turnstile e os eventos continuam nos mesmos pontos.

## 2. Validação no servidor (`src/lib/onboarding.server.ts` / `.functions.ts`)

- `registroSchema`: `documento_tipo`, `cnpj`, `cpf`, `cep`, `endereco`, `endereco_numero`, `bairro`, `cidade`, `uf` viram opcionais; nome, e-mail, senha, telefone, empresa e segmento continuam obrigatórios.
- A verificação de CPF/CNPJ duplicado só roda quando o documento vier preenchido (por contas antigas / futuros usos).
- Criação de organização, membro `owner`, assinatura em teste de 3 dias, histórico e e-mail de boas-vindas: sem mudança.

## 3. Gate de primeiro acesso (`src/components/complete-cadastro-gate.tsx`)

Hoje ele valida os dados completos de cobrança e pode aparecer logo após entrar. Passa a exigir apenas o nome do responsável; endereço e documento deixam de bloquear o acesso ao sistema — são pedidos na assinatura.

## 4. Dados de cobrança na assinatura (`src/components/dados-cobranca.tsx`, `src/routes/plano.tsx`, `src/routes/plano_.checkout.tsx`)

- Ao escolher o plano, o sistema carrega o que já existe na organização e mostra a etapa **"Dados de cobrança"** somente quando faltar algo.
- Campos pedidos: nome do titular, CPF/CNPJ, CEP, número, complemento (opcional). Endereço, bairro, cidade e UF continuam vindo automaticamente do CEP (ViaCEP) e ficam visíveis para conferência.
- E-mail e WhatsApp já cadastrados são reaproveitados; nada que já existe é digitado de novo.
- Se os dados já estiverem completos, vai direto para Pix ou Cartão.

## 5. Pagamento

- **Cartão:** apenas nome impresso, número, validade e CVV. O `creditCardHolderInfo` (nome, e-mail, CPF/CNPJ, CEP, número, telefone) e o `remoteIp` continuam sendo montados no servidor a partir dos dados da organização — sem gravar número do cartão nem CVV.
- **Pix:** se os dados obrigatórios do Asaas já existirem, gera o QR direto; nenhum campo de cartão é exigido.
- Cliente Asaas, assinatura, cobrança, webhook e renovação recorrente: sem alteração de lógica, só a origem dos dados passa a ser preenchida na etapa de assinatura.

## 6. Rastreamento (preservado)

`RegistrationStarted`, `RegistrationStepCompleted` (agora etapas 1 e 2), `CompleteRegistration` (só após conta + organização criadas), `ViewPlans`, `InitiateCheckout`, `AddPaymentInfo` e `Purchase` (só no webhook, com deduplicação por `event_id`). Pixel, CAPI e UTM inalterados.

## 7. Não muda

Preços, planos, descontos, 3 dias de teste, RLS, permissões, regras de assinatura, webhook, layout geral e demais módulos. Nenhuma coluna é removida e nenhum dado existente é apagado.

## Arquivos tocados

`src/routes/criar-conta.tsx`, `src/lib/onboarding.server.ts`, `src/lib/onboarding.functions.ts`, `src/components/complete-cadastro-gate.tsx`, `src/components/dados-cobranca.tsx`, `src/routes/plano.tsx`, `src/routes/plano_.checkout.tsx`. Sem migração de banco.
