import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRouterState } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useAcesso } from "@/hooks/use-acesso";
import { detalharAssinante } from "@/lib/assinaturas.functions";

export function AdminAssinanteDeepLink() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const { isSuperAdmin } = useAcesso();
  const detalhar = useServerFn(detalharAssinante);
  const [cadastroId, setCadastroId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || pathname !== "/assinantes") {
      setCadastroId(null);
      return;
    }
    setCadastroId(new URLSearchParams(window.location.search).get("cadastro"));
  }, [pathname]);

  const query = useQuery({
    queryKey: ["assinante-deep-link", cadastroId],
    enabled: Boolean(isSuperAdmin && cadastroId),
    queryFn: () => detalhar({ data: { organization_id: cadastroId! } }) as Promise<any>,
  });

  const fechar = () => {
    setCadastroId(null);
    if (typeof window !== "undefined") {
      window.history.replaceState({}, "", "/assinantes");
    }
  };

  if (!isSuperAdmin || !cadastroId) return null;

  const detalhe = query.data;
  const org = detalhe?.org;
  const assinatura = detalhe?.assinatura;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) fechar(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{org?.nome || "Detalhes do cadastro"}</DialogTitle>
          <DialogDescription>Cadastro aberto diretamente pela notificação do Gestor Pro.</DialogDescription>
        </DialogHeader>

        {query.isLoading ? (
          <div className="flex min-h-32 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : query.isError ? (
          <p className="text-sm text-destructive">Não foi possível carregar os detalhes deste cadastro.</p>
        ) : (
          <div className="space-y-3 text-sm">
            <div className="rounded-lg border p-3">
              <div className="font-medium">{org?.responsavel || "Responsável não informado"}</div>
              <div className="mt-1 text-muted-foreground">{org?.email || "E-mail não informado"}</div>
              <div className="text-muted-foreground">{org?.telefone || "Telefone não informado"}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{assinatura?.status || "sem assinatura"}</Badge>
              <Badge variant="outline">{detalhe?.usuarios ?? 0} usuário(s)</Badge>
              {org?.created_at && <span className="text-xs text-muted-foreground">Cadastro: {new Date(org.created_at).toLocaleString("pt-BR")}</span>}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
