# Empresa ativa na tela de Ordens (a premissa do erro não se confirmou)

## O que verifiquei agora, no banco e no código

- `primeplay.ofcial@gmail.com` (`3f7a48aa…`) é membro **owner e ativo de uma única organização: Kevin car** (`926bf35f-e6b1-424b-812b-63b41ec817b2`). Ele **não tem vínculo** com "Meu Negócio".
- `kevinmendes123321@gmail.com` (`fe0cfaea…`) é owner e ativo de **Meu Negócio** (`b53637ae…`) e é o **único** com papel global `super_admin`.
- O contexto de acesso é resolvido no servidor a partir do próprio usuário autenticado (`organization_members` do bearer da sessão), não de uma organização padrão global. Não existe campo de "organização padrão" para trocar.
- `src/routes/ordens.tsx` já consulta com `.eq("organization_id", orgId)` usando esse contexto, com a chave de cache por organização.

Ou seja: **não há o que alterar no banco** — trocar a organização de `primeplay` seria movê-lo para "Meu Negócio", o oposto do desejado. Se a tela mostrou dados de outra empresa, a explicação mais provável é a sessão em uso ser a da conta super-admin (`kevinmendes123321`), não a `primeplay`.

## O que proponho fazer

1. **Mostrar a empresa ativa na tela** (`src/routes/ordens.tsx`, no cabeçalho, junto ao contador de registros): nome da organização e e-mail da sessão atual. Elemento permanente e discreto, não é diagnóstico temporário.
2. **Mesmo indicador no Dashboard** (`src/routes/index.tsx`), para que qualquer divergência de conta fique óbvia antes de conferir números.
3. **Nenhuma alteração** em banco, RLS, `organization_members`, assinaturas, consultas, ordenação ou cálculos dos cards.

## Como validar

Entrar em aba anônima com `primeplay.ofcial@gmail.com`, abrir `/ordens` em "Todo o período" e conferir no cabeçalho: deve aparecer **Kevin car** e o e-mail `primeplay…`, com as OS #0173/#0172/#0171 no topo. Se aparecer outro nome de empresa, isso identifica na hora que a sessão aberta é outra.

## Detalhes técnicos

Uso apenas dos dados que `useAcesso()` já retorna (organização e membro do usuário autenticado) mais o e-mail da sessão do cliente Supabase. Nenhum novo endpoint, nenhuma nova consulta ao banco, nenhuma migration.
