import { createFileRoute } from "@tanstack/react-router";

import { dispararPushTesteTemporario } from "@/lib/push-test-temp.functions";

export const Route = createFileRoute("/inicio-push-test-6b1f9a3e")({
  loader: async () => dispararPushTesteTemporario(),
  component: PushTestResult,
});

function PushTestResult() {
  const data = Route.useLoaderData() as { ok?: boolean; sent?: number; removed?: number; failed?: number };
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-xl font-semibold">Teste de notificação</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Resultado: {JSON.stringify(data)}
      </p>
    </main>
  );
}
