# Ver a tela de "assinatura vencida"

## Objetivo
Visualizar a tela de bloqueio que aparece quando o teste grátis ou a assinatura vence, sem alterar nenhuma regra do sistema.

## Como a tela funciona hoje
- O componente `BloqueioScreen` (em `src/components/auth-gate.tsx`) aparece quando o contexto de acesso retorna `bloqueado = true`.
- O super admin nunca vê essa tela (ele é liberado antes da verificação).
- O proprietário bloqueado ainda consegue acessar "Meu plano" e o checkout para pagar.

## Caminhos para ver a tela

### Opção A — Entrar com uma conta já vencida (sem mexer em nada)
Já existem contas com assinatura vencida/cancelada no banco. Basta:
1. Sair da conta atual.
2. Entrar com o e-mail de uma conta vencida.
3. A tela de bloqueio aparece automaticamente.

### Opção B — Vencer temporariamente uma organização de teste (recomendado)
1. Escolher uma organização de teste (ex.: "joao bike" ou outra que você indicar).
2. Via SQL, alterar temporariamente o vencimento dessa organização para uma data passada (status `vencida`).
3. Entrar com a conta dessa organização e visualizar a tela de bloqueio (dono e funcionário veem versões diferentes da mensagem).
4. Tirar prints para conferência.
5. Reverter o vencimento para o valor original, deixando tudo como estava.

## O que NÃO será feito
- Nenhuma alteração de código, layout ou texto da tela.
- Nenhuma mudança permanente em dados — qualquer ajuste é temporário e revertido ao final.

## Detalhes técnicos
- A alteração temporária seria feita na tabela `organizations` (campos de status/vencimento da assinatura) via SQL, com registro do valor original para restauração exata.
- A verificação visual pode ser feita por você no preview ou por mim via navegador automatizado, com capturas de tela.
