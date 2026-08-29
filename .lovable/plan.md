# Limpar o diagnóstico e acertar os cards de Total faturado, Recebido e Pendente

## O que confirmei no código e no banco

- O bloco de diagnóstico temporário continua em `src/routes/ordens.tsx` (painel na tela, `console.log`, `staleTime: 0` e refetch forçado).
- Os cards somam `valor + valor_scanner` de cada lançamento. Isso **não é duplicação**: ao salvar a OS, `valor` guarda só os serviços e `valor_scanner` vai em coluna separada, então a soma dos dois é o total correto.
- Dois erros reais no cálculo:
  1. **O desconto nunca é subtraído.** A coluna `desconto` existe e o card ignora, então uma OS com desconto aparece inflada.
  2. **Pagamento parcial conta errado.** Uma OS marcada como "pago parcialmente" é tratada como totalmente pendente: o valor já recebido (`valor_recebido`) não entra em "Recebido". Também "a prazo" cai inteiro em pendente sem considerar o que já entrou.
- Somas reais de hoje, para conferência depois do ajuste (todo o período): Kevin car — faturado R$ 16.070, recebido R$ 13.610, pendente R$ 2.460. Meu Negócio — faturado R$ 14.870, recebido R$ 13.510, pendente R$ 1.360. Nenhuma das duas contas tem desconto lançado hoje, então os valores acima não devem mudar com a correção; o que muda é o comportamento daqui pra frente e no caso de pagamento parcial.
- Os R$ 17.200 e R$ 3.600 que você viu não correspondem a nenhuma soma atual dessas contas — depois do ajuste, se ainda aparecer valor divergente, o print da tela com o período selecionado permite fechar a diferença.

## O que será feito

1. **Remover a instrumentação temporária** de `src/routes/ordens.tsx`: painel de diagnóstico, `console.log`, recorte de OS 25–28/08, botão "Atualizar diagnóstico" e os campos extras que só existiam para isso. Fica só o contador normal de registros.
2. **Corrigir a fórmula do total de cada OS** para: `valor + valor_scanner - desconto`, aplicada de forma única na montagem da lista (a mesma fórmula usada no período anterior, para a comparação percentual continuar coerente).
3. **Corrigir Recebido e Pendente**:
   - Pago / cortesia / garantia: recebido = total da OS.
   - Pago parcialmente: recebido = `valor_recebido`, pendente = total − recebido.
   - Pendente / a prazo: recebido = `valor_recebido` quando houver, senão zero.
   - Pendente passa a ser somado por OS, e não como "total − recebido" global, evitando número negativo em caso de recebimento maior que o previsto.
4. **Manter o restante intacto**: mesma consulta por organização, mesma ordenação, mesmos filtros de período/busca/status, nenhuma mudança em banco, RLS, assinaturas ou checkout.
5. **Kauã Elétrica Automotiva**: nada a fazer — já está não arquivada, em teste válido até 01/09/2026, com as ordens dela intactas. Não vou alterar o status dela.

## Detalhes técnicos

- Alterações restritas a `src/routes/ordens.tsx`: `dados`, `dadosPassados`, `total`, `recebido`, `pendente` e os equivalentes do período anterior, além da remoção do bloco de diagnóstico.
- O tipo da linha ganha os campos já existentes no banco (`desconto`, `valor_recebido`) para o cálculo; nenhum campo novo é criado.
- Validação: typecheck e conferência dos cards em "Todo o período" contra as somas listadas acima.
