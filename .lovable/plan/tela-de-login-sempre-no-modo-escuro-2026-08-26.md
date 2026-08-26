# Tela de login sempre no modo escuro

Forçar o modo escuro exclusivamente na tela de login (`LoginScreen` em `src/components/auth-gate.tsx`), sem alterar o tema do restante do aplicativo.

## O que muda

1. **Forçar escuro no container da tela de login**
   - Envolver o conteúdo de `LoginScreen` em um elemento com a classe `dark`.
   - Isso faz com que todas as variáveis de cor e estilos `dark:` dentro da tela de login usem os tokens do modo escuro, independentemente do tema global.

2. **Ajustar a logo da tela de login**
   - Usar `variante="completa-escura"` no `<Logo />` da tela de login, garantindo texto branco sobre o fundo escuro forçado.

3. **Não alterar nada fora da tela de login**
   - O tema global (`src/lib/tema.ts`, `src/routes/__root.tsx`, `src/styles.css`) permanece inalterado.
   - A tela de bloqueio (`BloqueioScreen`) e demais telas não são modificadas.

## Arquivos alterados

- `src/components/auth-gate.tsx`

## Verificação

- Abrir a tela de login com o tema global em "claro": o fundo, inputs, texto e logo devem aparecer no modo escuro.
- Fazer login: o restante do app continua respeitando o tema escolhido pelo usuário.
