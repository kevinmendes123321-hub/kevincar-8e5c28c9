# Diagnóstico e correção segura dos dados após 25/08

## Diagnóstico confirmado

- O domínio não criou outro banco: os registros continuam no backend atual.
- A conta `kevinmendes123321@gmail.com` pertence à organização **Meu Negócio**. Nela existem 159 OS e a OS mais recente foi criada em 21/08/2026; não há OS criadas desde 25/08.
- A conta `primeplay.ofcial@gmail.com` pertence à organização **Kevin car**. Nela existem 172 OS, incluindo 13 criadas desde 25/08, com registros até 28/08/2026.
- Entre 25 e 28/08, a Kevin car também recebeu 3 clientes e 7 serviços de catálogo.
- Portanto, os dados não sumiram nem estão sendo cortados pela data: eles pertencem a outra organização/conta.
- As consultas principais de Dashboard e Ordens já usam a organização ativa como filtro explícito, por isso entrar na conta de Meu Negócio não deve exibir os dados da Kevin car.
- A sessão aberta no preview está deslogada, então ainda não foi possível validar visualmente qual empresa aparece depois do login.

## Plano de ação

1. **Preservar os dados atuais**
   - Não apagar, copiar, deduplicar, mover nem alterar `organization_id` de nenhum registro.
   - Usar o backup recuperável já gerado antes das mudanças anteriores como ponto de restauração.

2. **Validar as duas contas separadamente**
   - Entrar com `kevinmendes123321@gmail.com` e confirmar que Dashboard, Clientes, Ordens, Serviços e Estoque mostram apenas **Meu Negócio**.
   - Entrar separadamente com `primeplay.ofcial@gmail.com` e confirmar que as mesmas telas mostram apenas **Kevin car**, incluindo os registros de 25 a 28/08.
   - Registrar a empresa ativa, contagens e datas mais recentes apresentadas em cada sessão.

3. **Verificar filtros locais de período**
   - Conferir o período selecionado no Dashboard, Ordens e Relatórios em cada domínio/sessão.
   - Limpar somente preferências locais de período se estiverem presas em uma faixa antiga; não alterar dados do banco.

4. **Concluir conforme a intenção dos registros**
   - Se os lançamentos de 25 a 28/08 foram realmente cadastrados usando `primeplay.ofcial@gmail.com`, manter tudo em Kevin car e orientar o uso dessa conta para acessá-los.
   - Se esses registros deveriam legalmente pertencer a Meu Negócio, parar antes de qualquer transferência e preparar uma relação exata dos registros envolvidos para aprovação específica. Nenhuma transferência será automática.

5. **Validação final**
   - Confirmar que o novo domínio e o endereço anterior exibem os mesmos dados quando usados com a mesma conta.
   - Confirmar que criar um registro de teste em uma organização não o torna visível na outra.
   - Confirmar que o painel administrativo continua acessível ao super-admin sem liberar dados operacionais de outras empresas.

## Resultado esperado

Cada login verá exclusivamente sua própria organização. Os registros posteriores a 25/08 continuarão preservados em Kevin car, a menos que uma transferência pontual seja posteriormente revisada e autorizada com uma lista explícita de IDs.
