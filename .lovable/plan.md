# Estoque: código de barras, scanner e entrada rápida

## O que já existe hoje (verificado no projeto)

- Tabela `produtos` (por oficina) com: nome, **sku** (único por oficina quando preenchido), categoria, **quantidade**, **estoque_minimo**, preço de custo, preço de venda, observação, ativo.
- Tabela `estoque_movimentacoes` com histórico completo (entrada, saída por OS, ajuste, estorno) e saldo após cada movimento.
- Função de banco `movimentar_estoque` (entrada e ajuste, com histórico) e `reconciliar_estoque_os` (baixa e estorno automáticos pela Ordem de Serviço, com trava contra estoque negativo).
- Tela `/estoque` com lista, busca (nome, SKU, categoria), cards de totais, cadastro/edição, entrada, ajuste, histórico e inativação.
- Na Ordem de Serviço, o item do tipo "peça" já tem seletor de produto do estoque + quantidade, e a baixa/estorno já é feita pela reconciliação existente.
- **Não existe** campo de código de barras. Não existe leitor de câmera.

## O que precisa ser criado ou alterado

### 1. Banco (uma migração pequena, aditiva)
- Nova coluna opcional `codigo_barras` em `produtos`.
- Índice único parcial por oficina (só quando o código está preenchido) — o mesmo padrão já usado no SKU.
- Nada é apagado, nenhuma política de acesso muda, nenhum produto ou movimentação existente é afetado.

### 2. Cadastro de produto (`produto-form.tsx`)
- Novo campo **Código de barras** (opcional), com botão de **Scanner** ao lado.
- Reordenação leve dos campos já existentes na ordem pedida: Nome → Código de barras + Scanner → Estoque inicial → Preço de custo → Preço de venda → Estoque mínimo. Nenhum campo é removido.
- Ao digitar/escanear um código que já existe na oficina: em vez de deixar salvar duplicado, o formulário mostra o produto encontrado ("Lâmpada H7 — estoque 5") e oferece o botão **Fazer entrada nesse produto**, que abre o diálogo de entrada já existente.
- Salvar sem código de barras continua funcionando normalmente.

### 3. Scanner de câmera (componente novo)
- Novo componente de leitura por câmera usando a biblioteca `@zxing/browser`, carregada só quando o scanner abre (não pesa no resto do app).
- Funciona em Android e iPhone; câmera traseira por padrão; botão de fechar.
- Se a câmera for negada, o diálogo mostra o campo para digitar o código à mão.

### 4. Tela do Estoque (`/estoque`)
- Novo botão **+ Entrada** ao lado de "Novo produto", e um botão de scanner junto ao campo de busca.
- Fluxo do **+ Entrada**: escanear ou digitar/bipar com leitor USB → produto encontrado com o saldo atual → informar a quantidade recebida → confirmar. Usa a função `movimentar_estoque` que já existe, então o histórico continua igual.
- Se o código lido não existir, abre o cadastro de novo produto já com o código preenchido.
- A busca da lista passa a considerar também o código de barras.

### 5. Ordem de Serviço
- No item do tipo peça, ao lado do seletor de produto, um botão de scanner que localiza a peça pelo código de barras e a seleciona (preenchendo nome, preço e custo como já acontece hoje).
- **Nenhuma mudança na lógica de estoque**: a baixa e o estorno continuam pela reconciliação existente.

## Detalhes técnicos

- Migração: `ALTER TABLE public.produtos ADD COLUMN codigo_barras text` + `CREATE UNIQUE INDEX ... ON public.produtos (organization_id, codigo_barras) WHERE codigo_barras IS NOT NULL`. Sem alteração de RLS ou GRANT (a tabela já está configurada).
- Busca por código: consulta filtrada por `codigo_barras`, sob a política multi-tenant já vigente — uma oficina nunca enxerga o produto de outra.
- Novos arquivos: `src/components/codigo-barras-scanner.tsx` e `src/components/entrada-rapida-dialog.tsx`.
- Alterados: `src/components/produto-form.tsx`, `src/routes/estoque.tsx`, `src/lib/estoque.ts` (tipo + busca por código), `src/routes/ordens.tsx` (apenas o botão de scanner no item de peça).
- Dependência nova: `@zxing/browser` (importada de forma preguiçosa dentro do scanner).
- Sem alteração em assinaturas, planos, Asaas, financeiro, clientes ou nas funções de estoque do banco já existentes.

## Ajustes solicitados (incorporados)

1. **Código vazio** salva como vazio de verdade (nulo), nunca texto em branco; o índice único só considera códigos realmente preenchidos.
2. **Normalização**: espaços no início e no fim são removidos antes de salvar e antes de pesquisar. Nenhum dígito é alterado e nenhuma máscara é aplicada.
3. **Produto inativo**: se o scanner encontrar um produto inativo, ele não é selecionado nem movimentado — aparece um aviso de que o produto está inativo.

## Testes que serão feitos após implementar

Cadastro sem código; cadastro com código; código repetido na mesma oficina; escanear existente e dar entrada; escanear inexistente e abrir cadastro preenchido; digitação/leitor USB; scanner dentro da OS; baixa correta pela OS; estorno ao remover o item; produto inativo bloqueado; scanner no iPhone/Safari; isolamento entre oficinas.
