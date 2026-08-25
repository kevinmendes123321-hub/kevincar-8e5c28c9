# Check-up de Segurança — Gestor Pro

Diagnóstico completo (somente leitura, nada foi alterado). Resultado geral: **nenhuma vulnerabilidade crítica encontrada**. Há 4 pontos de endurecimento opcionais.

## 1. Isolamento multi-tenant (RLS)

Verificado direto no banco: **as 30 tabelas do schema público têm RLS ativo**.

- `clientes`, `veiculos`, `servicos_catalogo`, `servicos_veiculo`, `produtos`, `lancamentos`, `lancamento_itens`, `despesas`, `funcionarios`, `agendamentos`, `os_anexos`, `estoque_movimentacoes` e demais tabelas operacionais filtram por `can_access_org(organization_id)` tanto na leitura quanto na escrita (`WITH CHECK`), e a maioria ainda exige `org_ativa(...)` (bloqueia oficina sem plano) e permissão de papel (`has_permission`).
- O `organization_id` nunca depende do frontend: gatilhos `*_set_org` preenchem automaticamente pela sessão, e gatilhos `validar_vinculos_*` recusam vincular cliente/veículo/serviço/funcionário de outra oficina.
- Nenhuma tabela concede acesso ao papel `anon` (conferido: `clientes`, `lancamentos`, `organizations` = sem privilégio para anônimo). Todas as políticas são `TO authenticated`.
- Conclusão: um usuário comum **não consegue** ler nem alterar dados de outra oficina pela API.

## 2. Controle de acesso (RBAC / Super Admin)

- Papel de super admin fica na tabela separada `app_roles` (sem política de insert/update/delete — só leitura), lida pela função `SECURITY DEFINER` `is_super_admin()`. Hoje existe **exatamente 1 super admin: kevinmendes123321@gmail.com**.
- Todas as server functions administrativas (`listarAssinantes`, `criarAssinante`, `acaoAssinatura`, etc.) chamam `exigirAdminGeral`, que valida `is_super_admin` no servidor antes de qualquer operação.
- Tabelas globais (`subscriptions` escrita, `assinatura_pagamentos`, `subscription_history`) só são graváveis por `is_super_admin()` no próprio banco.
- Uma oficina comum (ex.: primeplay.ofcial@gmail.com) que abrir `/assinantes` vê a tela "Acesso restrito" e, mesmo forçando chamadas à API, recebe erro tanto na função de servidor quanto na RLS.

## 3. Conexão com o backend

- Cliente do navegador usa apenas `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` (chave pública), com sessão persistida.
- Chave de serviço só existe em `client.server.ts`, carregada via `await import(...)` dentro de handlers de servidor — não entra no bundle do navegador.
- Todo acesso a dados passa por tabelas oficiais + server functions do TanStack; não há chamadas diretas a APIs externas com credenciais no frontend.

## 4. Integração Asaas

- Chave `ASAAS_API_KEY` lida somente em `src/lib/asaas.server.ts` via `process.env` (servidor). **Zero ocorrências no código do frontend.**
- Webhook em `/api/public/asaas-webhook`: valida o cabeçalho `asaas-access-token` com comparação de tempo constante **antes** de ler o corpo; sem token configurado responde 503; token nunca é logado.
- Idempotência garantida por índice único em `asaas_webhook_eventos.event_id`.
- O webhook atualiza corretamente `subscriptions` (status, status_pagamento, vencimento, próxima cobrança) e grava histórico em `subscription_history`; estorno/cancelamento apenas muda status, sem apagar dados.
- Contratação de plano usa `organizacaoDoDono`: a oficina vem sempre da sessão (nunca de id enviado pelo navegador) e exige papel `owner`.

## Pontos de endurecimento sugeridos (opcionais, risco baixo)

1. `/assinantes`: o bloqueio na tela é client-side. Sugestão: redirecionar para `/` quando não for super admin (a API já está protegida — é só cosmético/defesa em profundidade).
2. `servicos_veiculo` e `push_subscriptions`: políticas sem o gate `org_ativa(...)`, diferente das demais tabelas. Alinhar para consistência pós-downgrade.
3. Tabelas legadas `chamados_emergencia` e `emergencia_config` (módulo de emergência removido da interface) continuam com política ampla por oficina — avaliar remover ou restringir.
4. Rotacionar o `ASAAS_WEBHOOK_TOKEN` na virada de sandbox para produção.

## Próximo passo

Se aprovar, aplico apenas os itens 1, 2 e 3 acima (guarda de rota no `/assinantes` e uma migração ajustando as políticas de `servicos_veiculo`, `push_subscriptions` e das tabelas de emergência). Nada mais é alterado.
