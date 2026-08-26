import logoClaro from "@/assets/gestorpro-logo.png.asset.json";
import logoEscuro from "@/assets/gestorpro-logo-dark.png.asset.json";
import { MARCA } from "@/lib/marca";
import { cn } from "@/lib/utils";
import { useTema } from "@/lib/tema";

export type LogoVariante = "completa" | "completa-escura" | "simbolo";

export const LOGO_URL: Record<LogoVariante, string> = {
  completa: logoClaro.url,
  "completa-escura": logoEscuro.url,
  // Servido pelo próprio site (public/), para carregar igual em preview e produção.
  simbolo: "/simbolo-gestorpro.png",
};

/**
 * Logo da plataforma Gestor Pro.
 * Use "simbolo" quando não houver espaço para a marca completa.
 */
export function Logo({
  variante = "completa",
  className,
}: {
  variante?: LogoVariante;
  className?: string;
}) {
  const { escuro } = useTema();
  
  // Se for variante completa, separamos o símbolo do texto
  if (variante === "completa" || variante === "completa-escura") {
    // "completa" acompanha o tema (texto escuro no claro, branco no escuro).
    // "completa-escura" força branco para fundos escuros (header, sidebar, bloqueio).
    const corTexto = variante === "completa-escura" || escuro ? "text-white" : "text-foreground";
    
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <img
          src={LOGO_URL.simbolo}
          alt=""
          className={cn(
            "h-full object-contain",
            !escuro && variante === "completa" && "brightness-100 contrast-100"
          )}
          loading="eager"
          decoding="async"
        />
        <span className={cn(
          "font-extrabold tracking-tight text-xl leading-none",
          corTexto
        )}>
          Gestor <span className="text-emerald-500">Pro</span>
        </span>
      </div>
    );
  }

  return (
    <img
      src={LOGO_URL[variante]}
      alt={MARCA.nome}
      className={cn("object-contain", className)}
      loading="eager"
      decoding="async"
    />
  );
}
