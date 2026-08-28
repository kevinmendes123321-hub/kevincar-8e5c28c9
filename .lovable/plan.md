# Proprietário bloqueado precisa conseguir contratar plano

## O que eu verifiquei antes de planejar

- Banco: todos os 14 vínculos de usuário em `organization_members` estão com papel `owner` e `ativo = true` — inclusive as contas com assinatura `vencida`, `cancelada` e teste expirado. Ninguém deixa de ser owner no banco quando a assinatura vence.
- Regras de leitura (RLS) de `organization_members`, `organizations`, `subscriptions` e `role_permissions` **não** dependem do plano nem do status da assinatura (`can_access_org` só compara a organização do usuário). Ou seja: RLS não é a causa e não será alterada.
- Servidor: `assinatura-asaas.functions.ts` só exige `role = 'owner'` para contratar — não olha status da assinatura. O fluxo de contratação em si não bloqueia o owner vencido.
- Rota: `/plano` já está liberada no `AuthGate` para usuário bloqueado.
- Tela `src/routes/plano.tsx` linha 95: `const ehDono = papel === "owner" || isSuperAdmin;` — `papel` vem de `contexto.papel`, e é `null` em três situações diferentes: enquanto carrega, quando a consulta falha e quando o usuário realmente é staff. Os três casos caem no mesmo ramo: aviso "Somente o proprietário..." + botão `disabled={!ehDono || ...}` (linha 459).

## Causa

O aviso e o botão desabilitado não são decididos por "usuário não é owner", e sim por "não tenho o papel em mãos". Como a consulta de contexto (`getContextoAcesso`) é a mesma que também carrega assinatura vencida/bloqueio, qualquer lentidão, falha de rede, token em renovação ou retorno vazio faz a tela tratar o proprietário como não-proprietário. Não há um estado "carregando/erro" separado do estado "é staff".

Ressalva honesta: como no banco todos os papéis estão corretos, a causa provável é essa leitura frágil do contexto na tela — mas ainda não reproduzi o erro na conta específica. Por isso o primeiro passo do plano é confirmar em qual estado o contexto chega para um owner vencido, e só depois aplicar a correção.

## Correção proposta (mínima)

1. **Confirmar o estado real** — abrir `/plano` autenticado como owner com assinatura vencida e inspecionar o retorno de `getContextoAcesso` (papel, organization_id, erro). Se o retorno vier com `papel: "owner"`, a correção é a 2; se vier vazio/erro, a correção é a 2 + 3.
2. **`src/routes/plano.tsx`** — separar os três estados:
   - carregando: nenhum aviso de "somente o proprietário", apenas estado de carregamento;
   - erro ao carregar: aviso de falha técnica com botão "Tentar novamente" — nunca a mensagem de não-proprietário, e nunca inferir staff só porque `papel` veio nulo;
   - contexto carregado com papel diferente de owner: mantém exatamente o comportamento atual (aviso + botão desabilitado) — staff continua sem poder contratar;
   - owner (ou super admin): botões sempre habilitados, independentemente de status `vencida`, `cancelada`, `suspensa` ou teste expirado.
   A tentativa de contratar continua validada no servidor, que já recusa quem não é owner — então nenhum staff ganha acesso por causa dessa mudança.
3. **`src/lib/assinaturas.functions.ts`** (somente se o passo 1 mostrar contexto incompleto) — garantir que `papel` e `organization_id` sejam sempre devolvidos, buscando o vínculo do usuário sem depender da leitura conjunta dos dados da organização, para que o papel nunca se perca quando a organização estiver bloqueada.

## Fora do escopo (não será tocado)

Preços, planos, descontos, teste grátis, Asaas, webhook, checkout, RLS, dados existentes, organizações, permissões de staff, Super Admin e outras telas.

## Testes

- Owner com assinatura ativa gerencia o plano normalmente.
- Owner com teste vencido consegue selecionar plano, período e clicar em "Assinar agora".
- Owner com assinatura vencida/cancelada consegue assinar de novo e chegar em Pix/cartão.
- Staff com plano vencido continua vendo o aviso e com o botão desabilitado, e a chamada direta ao servidor continua recusada.
- Super Admin segue funcionando.
- Após pagamento confirmado, o acesso volta ao normal (fluxo já existente, apenas conferido).
