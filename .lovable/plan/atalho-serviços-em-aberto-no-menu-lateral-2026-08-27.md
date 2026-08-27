# Atalho "Serviços em aberto" no menu lateral

## O que já existe (será reutilizado)

- `src/routes/ordens.tsx` já aceita o parâmetro de URL `?status=` (hoje só trata `orcamento`) e já tem o estado `filtroStatus` com um seletor de status na lista.
- `src/lib/os-status.ts` já define todos os status do projeto.
- O menu lateral (`src/components/app-sidebar.tsx`) renderiza links simples na seção Operação.

## Lógica do filtro

Status considerados "em aberto" (já existentes, nada novo):

- `orcamento`, `aguardando_aprovacao`, `aprovado`, `em_servico`, `aguardando_peca`

Excluídos: `finalizado`, `entregue`, `cancelado`, `recusado`, `concluido` (histórico).

## Alterações (3 arquivos, nada mais)

1. **`src/lib/os-status.ts`** — adicionar apenas uma constante `STATUS_ABERTOS` com a lista acima (nenhum status novo é criado).

2. **`src/routes/ordens.tsx`** — estender o tratamento do parâmetro `?status=`:
   - Quando `status=abertos`, inicializar `filtroStatus` com o valor `"abertos"`.
   - No filtro da lista, tratar `"abertos"` como `STATUS_ABERTOS.includes(item.status)`.
   - Adicionar a opção "Em aberto" no seletor de status existente, para o usuário poder sair do filtro se quiser.
   - Nenhuma outra alteração na tela: busca, filtro de pagamento, datas, modal e KPIs continuam iguais.

3. **`src/components/app-sidebar.tsx`** — adicionar na seção **Operação**, logo após "Ordens de serviço", o item:
   - Título: "Serviços em aberto", ícone `ClipboardList` (lucide), link para `/ordens?status=abertos`.

## O que NÃO será tocado

Banco de dados, RLS, permissões, assinaturas, Asaas, checkout, outras telas, demais itens do menu, dados existentes.

## Teste

- Clicar em "Serviços em aberto" → lista mostra só OS com status em aberto.
- Trocar o seletor para "Todos" → lista completa volta.
- "Ordens de serviço" continua abrindo a lista completa normalmente.
