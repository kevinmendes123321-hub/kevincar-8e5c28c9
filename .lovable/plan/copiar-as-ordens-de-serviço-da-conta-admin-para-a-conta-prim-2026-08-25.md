# Copiar as ordens de serviço da conta admin para a conta primeplay

## O que foi verificado no banco

- A conta `primeplay.ofcial@gmail.com` é dona da empresa **"joao bike"** (`926bf35f…`), plano Básico ativo.
- Essa empresa está **totalmente vazia**: 0 lançamentos, 0 clientes, 0 veículos, 0 produtos, 0 agendamentos. Nada foi apagado — nunca houve dado ali.
- Todo o histórico está na empresa **"Meu Negócio"** (conta admin `kevinmendes123321@gmail.com`): **159 lançamentos**, 6 itens de OS, 23 veículos, 1 cliente, 0 anexos.
- Dos 159 lançamentos: 5 têm veículo vinculado, nenhum tem cliente ou responsável vinculado.
- Papéis hoje: `kevinmendes123321@gmail.com` é **super admin** da plataforma; `primeplay.ofcial@gmail.com` é **owner** (dono) da empresa "joao bike". O sistema só tem esses dois níveis: super admin (plataforma inteira) e owner (dono da empresa).

## O que vou fazer

Copiar (duplicar) o histórico da empresa "Meu Negócio" para a empresa "joao bike", **sem apagar nem alterar nada na conta admin**:

1. Copiar os 23 veículos e o 1 cliente para a nova empresa.
2. Copiar os 159 lançamentos, com data, descrição, valor, veículo, placa, serviço, status, situação de pagamento, desconto, scanner e observações preservados.
3. Copiar os 6 itens de serviço/peça vinculados às respectivas OS copiadas.
4. Religar os 5 lançamentos que apontam para veículo às cópias corretas dos veículos na nova empresa.
5. Conferir ao final que "joao bike" mostra os mesmos 159 lançamentos e o mesmo faturamento total da conta admin.

## Papéis

- `kevinmendes123321@gmail.com` continua **super admin** — nada muda.
- `primeplay.ofcial@gmail.com` continua **owner** da empresa "joao bike", que já é o nível máximo dentro da própria empresa (acesso total a OS, financeiro, equipe, plano e configurações). Não vou torná-la super admin, porque isso daria acesso a todas as empresas da plataforma e ao painel de assinantes. Se for isso mesmo que você quer, é só avisar que eu incluo.


## Detalhes técnicos

- Migração de dados única com CTEs e tabelas de mapeamento `id_antigo → id_novo` para `veiculos`, `clientes` e `lancamentos`.
- Novos `id` gerados com `gen_random_uuid()`; `numero` deixado nulo para o trigger `set_lancamento_numero` renumerar por empresa; `token_publico` novo por linha (link público antigo continua válido só na origem).
- Ordem de inserção respeita os triggers de validação (`validar_vinculos_veiculo`, `validar_vinculos_lancamento`, `validar_item_produto`): clientes → veículos → lançamentos → itens.
- `responsavel_id` e `produto_id` ficam nulos (não existem funcionários nem produtos na empresa destino), evitando erro de "pertence a outra oficina".
- Nenhuma alteração em RLS, planos, assinaturas, Asaas ou código do app. Nada é removido da conta admin.
