import { createFileRoute, Link } from "@tanstack/react-router";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { MARCA } from "@/lib/marca";
import { linkSuporte } from "@/lib/whatsapp";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/test-bloqueio")({
  component: TestBloqueio,
});

function TestBloqueio() {
  return (
    <div className="dark" style={{ colorScheme: "dark" }}>
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
        <div className="relative w-full max-w-sm">
          <div className="absolute -inset-1 rounded-[24px] bg-primary/10 blur-2xl" />

          <div className="relative rounded-[24px] border border-primary/20 bg-card/80 p-6 text-center shadow-2xl backdrop-blur-xl">
            <Logo variante="completa-escura" className="mx-auto h-12 w-auto" />
            <h1 className="mt-4 text-lg font-bold text-foreground">
              Sua assinatura venceu
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Seus dados continuam guardados. Escolha um plano para voltar a usar o sistema agora mesmo.
            </p>
            <div className="mt-6 space-y-2">
              <Button asChild className="w-full">
                <Link to="/plano">Ver planos e assinar</Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <a
                  href={linkSuporte(`Quero ativar minha assinatura ${MARCA.nome}.`)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Falar com o suporte
                </a>
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => void supabase.auth.signOut()}
              >
                Sair
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
