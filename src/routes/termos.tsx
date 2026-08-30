import { createFileRoute } from "@tanstack/react-router";

import { FooterPublico } from "@/components/marketing/pagina-vendas";
import { Logo } from "@/components/logo";
import { MARCA, linkSuporte } from "@/lib/marca";
import { linkCanonico, metaPagina } from "@/lib/seo";
import { TESTE_DIAS } from "@/lib/vendas";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: metaPagina(
      "Termos de Uso",
      `Condições de uso do ${MARCA.nome}: contas, planos, teste grátis, responsabilidades e cancelamento.`,
      "/termos",
    ),
    links: linkCanonico("/termos"),
  }),
  component: Termos,
});

function Termos() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4">
          <a href="/inicio" className="flex items-center" aria-label={`${MARCA.nome} — início`}>
            <Logo variante="completa" className="h-7 w-auto" />
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold tracking-tight">Termos de Uso</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Estes termos regem o uso do {MARCA.nome}.
        </p>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-lg font-semibold text-foreground">1. O serviço</h2>
            <p className="mt-2">
              O {MARCA.nome} é um sistema web de gestão para negócios de serviços. Ele permite
              cadastrar clientes, itens atendidos, ordens de serviço, produtos, equipe e informações
              financeiras da sua empresa.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">2. Conta e responsabilidade</h2>
            <p className="mt-2">
              A conta é criada por você, com e-mail e senha próprios, e vinculada a uma empresa.
              Você é responsável por manter a senha em sigilo, pelas informações cadastradas e pelo
              uso feito por quem receber acesso da sua empresa.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">3. Teste grátis</h2>
            <p className="mt-2">
              Novas contas recebem {TESTE_DIAS} dias de teste com todos os recursos do Gestor Pro. Não
              pedimos cartão de crédito e não há cobrança automática ao final do período. Terminado
              o teste, o acesso fica suspenso até a contratação de um plano — seus dados continuam
              guardados.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">4. Planos e usuários</h2>
            <p className="mt-2">
              O plano Gestor Pro inclui todos os recursos e 1 usuário com login. Funcionários sem acesso próprio ao sistema podem ser cadastrados para serviços, equipe, comissões, agenda e relatórios sem ocupar a vaga de login.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">5. Mudança de plano</h2>
            <p className="mt-2">
              Assinaturas e históricos dos planos antigos continuam preservados. Para novas contratações, existe somente o plano Gestor Pro. Logins adicionais poderão ser contratados futuramente, sem que funcionários cadastrados sem login sejam cobrados.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">6. Uso adequado</h2>
            <p className="mt-2">
              Não é permitido usar o sistema para atividades ilegais, tentar acessar dados de outras
              empresas, sobrecarregar a plataforma ou reproduzir o serviço sem autorização.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">7. Disponibilidade</h2>
            <p className="mt-2">
              Trabalhamos para manter o serviço disponível, mas podem ocorrer interrupções por
              manutenção ou por falhas de terceiros. Recomendamos manter cópias das informações
              essenciais do seu negócio.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">8. Cancelamento</h2>
            <p className="mt-2">
              Você pode cancelar quando quiser, sem multa e sem fidelidade, avisando o suporte. Após
              o cancelamento, o acesso é encerrado e seus dados podem ser removidos mediante
              solicitação.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">9. Contato</h2>
            <p className="mt-2">
              Dúvidas sobre estes termos podem ser enviadas pelo{" "}
              <a
                href={linkSuporte("Olá! Tenho uma dúvida sobre os Termos de Uso.")}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-primary hover:underline"
              >
                suporte no WhatsApp
              </a>
              .
            </p>
          </section>
        </div>
      </main>

      <FooterPublico />
    </div>
  );
}
