# Correção da cor do texto nos inputs da tela de login

## Problema
Após forçar o modo escuro exclusivamente na tela de login, o texto digitado nos campos de e-mail e senha ficou preto (ou próximo do preto), prejudicando a legibilidade sobre o fundo escuro.

## Diagnóstico
- `src/components/auth-gate.tsx` envolve o `LoginScreen` em uma camada `<div className="dark">` para forçar o tema escuro sem afetar o restante do app.
- Os inputs já usam `text-foreground`, mas a cor real pode estar sendo sobrescrita pelo componente `Input` do shadcn/ui ou por regras de placeholder/autofill do navegador.
- É preciso garantir que, dentro do container `.dark` da tela de login, o texto digitado nos inputs seja claro (branco/cinza-claro) e visível.

## Plano de ação

1. **Inspecionar o componente `Input`**
   - Verificar `src/components/ui/input.tsx` para entender se há estilos padrão que conflitem com `text-foreground` no modo escuro.

2. **Aplicar cor de texto explícita e resiliente nos inputs de login**
   - Nos campos de e-mail e senha de `src/components/auth-gate.tsx`, adicionar classes que forcem texto claro dentro do container escuro.
   - Considerar também o estado de `placeholder` e `autofill` do navegador, que costumam escurecer o texto em inputs com fundo escuro.

3. **Verificar contraste e estados de foco**
   - Garantir que o texto permaneça legível ao digitar, ao focar e ao usar o lembrete de senha do navegador.

4. **Testar visualmente**
   - Capturar screenshots da tela de login com tema global claro e escuro, confirmando que o texto dos inputs está branco/claro nos dois casos.

## Escopo
- Apenas a tela de login (`LoginScreen` em `src/components/auth-gate.tsx`) e o componente `Input` se necessário.
- Nenhuma alteração no tema global ou em outras telas.
