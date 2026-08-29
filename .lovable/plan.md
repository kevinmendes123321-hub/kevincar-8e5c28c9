# Isolamento estrito por empresa (Kevin car x Meu Negócio)

Objetivo: cada conta enxerga somente a própria empresa nas telas operacionais, sem mover nenhum registro nem alterar `organization_id` de nada. O super-admin continua com o painel de assinantes.

## 1. Backup recuperável (antes de qualquer alteração)
- Exportação CSV de todas as tabelas multiempresa e de controle (organizations, organization_members, subscriptions, subscription_history, clientes, veiculos, lancamentos, lancamento_itens, servicos_catalogo, produtos, estoque_movimentacoes, funcionarios, despesas, agendamentos, agenda_config, agenda_bloqueios, expediente, os_anexos, convites_acesso, app_roles) para `/mnt/documents/backup-<data>/`.
- Snapshot em texto das definições atuais de políticas RLS e das funções `can_access_org`, `set_org_id`, `default_org_id`, salvo junto ao backup para rollback exato.
- Nenhum registro é apagado, copiado ou reassociado em nenhuma etapa.

## 2. Banco — funções alteradas (migração)
- `can_access_org(_org uuid)`: remover o bypass `is_super_admin()`. Passa a ser apenas `_org = current_org_id()`. Isso corrige de uma vez todas as políticas operacionais (clientes, veiculos, lancamentos, lancamento_itens, servicos_catalogo, produtos, estoque_movimentacoes, funcionarios, despesas, agenda*, agendamentos, os_anexos, servicos_veiculo, push_subscriptions, message_templates, convites_acesso, organizations/subscriptions/subscription_history na visão do próprio membro).
- `set_org_id()` (trigger BEFORE INSERT em todas as tabelas operacionais): remover o fallback `default_org_id()`. Novo comportamento:
  - `organization_id` nulo + usuário autenticado com empresa → preenche com `current_org_id()`;
  - `organization_id` nulo e sem empresa ativa → erro "Usuário sem empresa ativa";
  - `organization_id` informado por usuário autenticado diferente da empresa ativa → erro;
  - gravações sem `auth.uid()` (service role: webhook Asaas, portal público, onboarding, rotinas de servidor) continuam aceitas desde que o `organization_id` venha explícito no payload — que é exatamente o que o código já faz hoje.
- `default_org_id()`: mantida no banco (para não quebrar dependências), mas deixa de ser usada em qualquer caminho de gravação.
- `is_super_admin()` e `app_roles`: preservadas e continuam sendo usadas nas políticas administrativas já existentes (organizations, organization_members, subscriptions, subscription_history, assinatura_pagamentos, plan_features, role_permissions, utmify_envios, asaas_webhook_eventos, chamados_emergencia, emergencia_config). Nenhuma dessas políticas é alterada — por isso o painel de assinantes continua funcionando.
- `has_permission()` e `org_tem_recurso()`: mantidas como estão (permissão/plano), pois o escopo de empresa passa a ser garantido por `can_access_org`.

Nada de DELETE, UPDATE em dados, merge de organizações, troca de dono ou criação de empresa.

## 3. Frontend — filtro explícito por organization_id
Adicionar `.eq("organization_id", contexto.organization_id)` (e bloqueio de consulta quando não houver empresa ativa) nas consultas operacionais das telas:
- `src/routes/ordens.tsx`, `src/routes/clientes.tsx`, `src/routes/veiculos.tsx` (ou equivalente de itens), `src/routes/estoque.tsx`, `src/routes/mecanicos.tsx`, `src/routes/agenda.tsx`, `src/routes/relatorios.tsx`, `src/routes/servicos*.tsx`, `src/routes/index.tsx` (dashboard).
- O `organization_id` já é exposto por `getContextoAcesso` / `useAcesso`, então não é preciso criar contexto novo.
- Nenhuma mudança visual, de regra de negócio, checkout, preços ou autenticação.

## 4. Verificação antes de aplicar o SQL genérico
- Conferido: o webhook do Asaas (`src/routes/api/public/asaas-webhook.ts` + `src/lib/asaas-webhook.server.ts`), o portal público, a agenda pública e o onboarding usam o cliente de serviço e gravam `organization_id` explícito — não dependem de `auth.uid()` nem do fallback.
- Conferido: as tabelas gravadas pelo webhook (subscriptions, assinatura_pagamentos, subscription_history, asaas_webhook_eventos) não possuem o gatilho `set_org_id`.

## 5. Execução por etapas, com validação após cada uma
1. Backup/exportação + snapshot das definições. Validar arquivos gerados.
2. Migração de `can_access_org`. Validar: leitura cruzada bloqueada; painel de assinantes ainda lista todas as empresas.
3. Migração de `set_org_id`. Validar: criação de OS/cliente normal nas duas contas; gravação sem empresa é rejeitada.
4. Filtros explícitos no frontend. Validar telas.
5. Testes com duas sessões (kevinmendes123321 vê só Meu Negócio; primeplay.ofcial vê só Kevin car; serviço criado numa conta não aparece na outra; checkout e webhook Asaas respondendo).

## Rollback
Restaurar as definições anteriores de `can_access_org` e `set_org_id` a partir do snapshot (uma migração de reversão) e reverter os arquivos do frontend. Como nenhum dado é modificado, o rollback é apenas de lógica.
