# Corrigir teclado fechando em "Dados de cobrança"

## Causa identificada

Em `src/components/dados-cobranca.tsx` existem duas causas reais, ambas confirmadas na leitura do arquivo:

1. **Componente definido dentro do componente pai.** `InputModern` é declarado no corpo de `DadosCobranca` (linha ~151). A cada tecla o estado muda, o pai re-renderiza e o React cria um *tipo de componente novo* — o `<input>` é desmontado e remontado. No iOS isso fecha o teclado; no Android/desktop o cursor pula para o fim.

2. **Renderização condicional baseada no valor digitado.** Os campos são exibidos com `{!form.responsavel && ...}`, `{!form.documento && ...}`, `{!form.cep && ...}` etc. Assim que o primeiro caractere é digitado, a condição vira falsa e o próprio input focado desaparece da tela.

O padrão já usado e estável no projeto está em `src/components/cartao-form.tsx`: JSX direto com uma constante de `className` (`safari-input-fix`), nada de componente interno.

## Correção (mínima e localizada)

- Extrair `InputModern` para **fora** do componente (módulo, envolvido em `memo`), mantendo exatamente a mesma marcação, ícones, classes e mensagens de erro. Nada de layout muda.
- Trocar as condições `!form.campo` por um **snapshot calculado uma única vez no carregamento** (os campos que faltavam quando os dados foram buscados). Assim o conjunto de campos exibidos fica estável durante a digitação: o que apareceu continua na tela até salvar.
- Manter `safari-input-fix`, `text-base` e adicionar `autoComplete`/`inputMode` adequados por campo (nome, documento numérico, e-mail, telefone, CEP, número) — melhora teclado móvel sem mudar aparência.
- Manter máscaras (`formatarDocumento`, `formatarCep`, `mascararTelefone`) como estão: elas são aplicadas em `value`, não causam remount uma vez que o componente deixa de ser recriado.
- Preservar a busca de CEP no `onBlur` (não durante a digitação), como já é hoje.

## Verificação

- Typecheck.
- Playwright em viewport de iPhone: digitar em cada campo do modal (nome, CPF/CNPJ, e-mail, telefone, CEP, número, complemento, bairro, cidade, UF) e conferir que `document.activeElement` permanece o mesmo input e o valor acumula corretamente caractere a caractere.
- Conferir também o modo `apenasBasico` (fluxo Pix).

## Não muda

Layout, textos, dados salvos, `salvarDadosCobranca`, integração Asaas, Pix, cartão, planos, preços, assinatura, RLS, Pixel/CAPI. Apenas `src/components/dados-cobranca.tsx` é tocado.
