# Tela de "assinatura vencida" no modo escuro

## Objetivo
Deixar a tela de bloqueio por assinatura vencida exclusivamente no modo escuro, igual foi feito com a tela de login, sem afetar o restante do aplicativo.

## O que mudar
- Atualizar o componente `BloqueioScreen` em `src/components/auth-gate.tsx` para renderizar sempre em tema escuro.
- Ajustar fundo, card, textos, botões e logo para garantir legibilidade em fundo escuro.
- Manter o comportamento existente: dono vê botão "Ver planos e assinar", funcionário vê mensagem para contatar o proprietário.

## Detalhes técnicos
- Envelopar o `BloqueioScreen` em um container `.dark` e forçar `color-scheme: dark` via estilo inline, assim como a tela de login.
- Trocar o fundo por uma cor escura da paleta oficial (navy #0F172A via token).
- Usar superfície de card escura (ex.: `bg-[#1E293B]` ou token equivalente) para manter contraste.
- Garantir que todos os textos e inputs (se houver) usem cores claras.
- Trocar a logo para a variante escura (`completa-escura`) se houver.

## O que NÃO será feito
- Nenhuma mudança nas regras de bloqueio, vencimento ou redirecionamento.
- Nenhuma alteração em outras telas do sistema.
