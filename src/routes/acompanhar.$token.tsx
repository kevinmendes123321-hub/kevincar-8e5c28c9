import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { statusDef } from "@/lib/os-status";
import { consultarOS, decidirOrcamento } from "@/lib/portal.functions";

export const Route = createFileRoute("/acompanhar/$token")({
  head: () => ({
    meta: [
      { title: "Acompanhar ordem de serviço" },
      {
        name: "description",
        content: "Acompanhe o andamento do seu serviço, veja os valores e aprove o orçamento.",
      },
      { property: "og:title", content: "Acompanhar ordem de serviço" },
      {
        property: "og:description",
        content: "Status do serviço, itens, valores e aprovação do orçamento.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AcompanharOS,
});

import { brl } from "@/lib/utils";

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

function AcompanharOS() {
  const { token } = Route.useParams();
  const consultar = useServerFn(consultarOS);
  const decidir = useServerFn(decidirOrcamento);
  const queryClient = useQueryClient();
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["portal-os", token],
    queryFn: () => consultar({ data: { token } }),
    retry: false,
  });

  const responder = useMutation({
    mutationFn: (decisao: "aprovado" | "recusado") =>
      decidir({ data: { token, decisao, ...(decisao === "recusado" ? { motivo } : {}) } }),
    onSuccess: () => {
      toast.success("Resposta registrada. Obrigado!");
      setRecusando(false);
      void queryClient.invalidateQueries({ queryKey: ["portal-os", token] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  if (!data) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-2 px-5 text-center">
        <h1 className="text-xl font-bold">Link indisponível</h1>
        <p className="text-muted-foreground">
          Este link de acompanhamento não existe mais ou foi desativado pela oficina.
        </p>
      </main>
    );
  }

  const status = statusDef(data.status);
  const numero = data.numero != null ? `#${String(data.numero).padStart(4, "0")}` : "";
  const servicos = data.itens.filter((i) => i.tipo !== "peca");
  const pecas = data.itens.filter((i) => i.tipo === "peca");

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-6">
      <header className="space-y-1 text-center">
        <p className="text-sm text-muted-foreground">{data.empresa}</p>
        <h1 className="text-2xl font-bold">Ordem de serviço {numero}</h1>
        <p className="text-sm text-muted-foreground">
          {new Date(`${data.data}T00:00:00`).toLocaleDateString("pt-BR")}
        </p>
      </header>

      <section className="rounded-2xl border p-4 text-center">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Situação atual</p>
        <p
          className={`mt-2 inline-flex rounded-full px-4 py-2 text-lg font-bold ${status.classe}`}
        >
          {status.label}
        </p>
      </section>

      <section className="space-y-1 rounded-2xl border p-4 text-sm">
        {data.cliente && (
          <p>
            <span className="text-muted-foreground">Cliente: </span>
            {data.cliente}
          </p>
        )}
        {data.item && (
          <p>
            <span className="text-muted-foreground">Item: </span>
            {data.item}
          </p>
        )}
        {data.placa && (
          <p>
            <span className="text-muted-foreground">Placa: </span>
            {data.placa}
          </p>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border p-4">
        {servicos.length > 0 && (
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">Serviços</h2>
            {servicos.map((i, idx) => (
              <div key={`s-${idx}`} className="flex justify-between gap-3 text-sm">
                <span>
                  {i.nome}
                  {i.quantidade > 1 ? ` (${i.quantidade}x)` : ""}
                </span>
                <span className="tabular-nums">{brl(i.valor * i.quantidade)}</span>
              </div>
            ))}
          </div>
        )}

        {pecas.length > 0 && (
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">Peças e produtos</h2>
            {pecas.map((i, idx) => (
              <div key={`p-${idx}`} className="flex justify-between gap-3 text-sm">
                <span>
                  {i.nome}
                  {i.quantidade > 1 ? ` (${i.quantidade}x)` : ""}
                </span>
                <span className="tabular-nums">{brl(i.valor * i.quantidade)}</span>
              </div>
            ))}
          </div>
        )}

        {data.scanner > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Scanner</span>
            <span className="tabular-nums">{brl(data.scanner)}</span>
          </div>
        )}
        {data.desconto > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Desconto</span>
            <span className="tabular-nums">- {brl(data.desconto)}</span>
          </div>
        )}

        <div className="flex items-baseline justify-between border-t pt-3">
          <span className="font-semibold">Total</span>
          <span className="text-2xl font-bold tabular-nums">{brl(data.total)}</span>
        </div>
      </section>

      {data.fotos.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Fotos do serviço</h2>
          <div className="grid grid-cols-2 gap-2">
            {data.fotos.map((f, i) => (
              <figure key={f.id}>
                <img
                  src={f.url}
                  alt={
                    f.legenda ??
                    `Registro fotográfico ${i + 1} do serviço ${numero} ${
                      data.item ?? ""
                    } ${data.placa ?? ""}`.trim()
                  }
                  loading="lazy"
                  className="h-32 w-full rounded-xl object-cover"
                />
              </figure>
            ))}
          </div>
        </section>
      )}

      {data.aprovacao_status ? (
        <section className="flex items-center gap-2 rounded-2xl border p-4 text-sm">
          {data.aprovacao_status === "aprovado" ? (
            <CheckCircle2 className="h-5 w-5 text-success" />
          ) : (
            <XCircle className="h-5 w-5 text-destructive" />
          )}
          <span>
            Orçamento {data.aprovacao_status === "aprovado" ? "aprovado" : "recusado"}
            {data.aprovacao_em ? ` em ${dataHora(data.aprovacao_em)}` : ""}.
          </span>
        </section>
      ) : data.pode_decidir ? (
        <section className="space-y-3">
          {recusando ? (
            <div className="space-y-2 rounded-2xl border p-4">
              <label htmlFor="motivo" className="text-sm font-medium">
                Quer contar o motivo? (opcional)
              </label>
              <Textarea
                id="motivo"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ex.: vou fazer em outro momento"
              />
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setRecusando(false)}
                  disabled={responder.isPending}
                >
                  Voltar
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => responder.mutate("recusado")}
                  disabled={responder.isPending}
                >
                  Confirmar recusa
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Button
                size="lg"
                className="h-14 w-full text-base"
                onClick={() => responder.mutate("aprovado")}
                disabled={responder.isPending}
              >
                {responder.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
                Aprovar orçamento
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-14 w-full text-base"
                onClick={() => setRecusando(true)}
                disabled={responder.isPending}
              >
                Recusar orçamento
              </Button>
            </div>
          )}
        </section>
      ) : null}

      <footer className="pb-6 text-center text-xs text-muted-foreground">
        Em caso de dúvida, fale com a {data.empresa}.
      </footer>
    </main>
  );
}
