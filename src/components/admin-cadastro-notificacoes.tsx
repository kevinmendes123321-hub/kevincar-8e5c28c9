import { useEffect, useMemo, useState } from "react";
import { Bell, BellRing, Loader2, Send, Smartphone } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAcesso } from "@/hooks/use-acesso";
import { listarAssinantes } from "@/lib/assinaturas.functions";
import {
  obterChavePublicaPushAdmin,
  registrarPushAdmin,
  testarPushAdmin,
} from "@/lib/admin-notificacoes.functions";

type Cadastro = {
  id: string;
  nome: string;
  responsavel: string | null;
  created_at: string;
};

const LAST_SEEN_KEY = "gestorpro:admin-cadastros:last-seen";

function urlBase64ToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

async function obterServiceWorkerAtivo() {
  let registration = await navigator.serviceWorker.getRegistration("/");

  if (!registration) {
    registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  } else {
    await registration.update().catch(() => undefined);
  }

  if (registration.active) return registration;

  return await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      window.setTimeout(
        () =>
          reject(
            new Error(
              "O aplicativo ainda está atualizando. Feche e abra o Gestor Pro e tente novamente.",
            ),
          ),
        12000,
      ),
    ),
  ]);
}

export function AdminCadastroNotificacoes() {
  const { isSuperAdmin, isLoading } = useAcesso();
  const listar = useServerFn(listarAssinantes);
  const obterChavePublica = useServerFn(obterChavePublicaPushAdmin);
  const registrarPush = useServerFn(registrarPushAdmin);
  const testarPush = useServerFn(testarPushAdmin);
  const navigate = useNavigate();

  const [lastSeen, setLastSeen] = useState<string | null>(null);
  const [ativando, setAtivando] = useState(false);
  const [testando, setTestando] = useState(false);

  const query = useQuery({
    queryKey: ["admin-cadastros-notificacoes"],
    queryFn: () => listar() as Promise<Cadastro[]>,
    enabled: isSuperAdmin,
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
  });

  const lista = query.data ?? [];

  useEffect(() => {
    if (!isSuperAdmin || !lista.length || typeof window === "undefined") return;
    const salvo = window.localStorage.getItem(LAST_SEEN_KEY);
    if (salvo) return void setLastSeen(salvo);
    const inicial = lista[0]?.created_at ?? new Date().toISOString();
    window.localStorage.setItem(LAST_SEEN_KEY, inicial);
    setLastSeen(inicial);
  }, [isSuperAdmin, lista.length]);

  const novos = useMemo(
    () =>
      lastSeen
        ? lista.filter((item) => new Date(item.created_at) > new Date(lastSeen))
        : [],
    [lastSeen, lista],
  );

  if (isLoading || !isSuperAdmin) return null;

  const marcarLidas = () => {
    const agora = lista[0]?.created_at ?? new Date().toISOString();
    window.localStorage.setItem(LAST_SEEN_KEY, agora);
    setLastSeen(agora);
  };

  const renovarAssinaturaPush = async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      throw new Error("Este aparelho não oferece suporte a notificações Web Push.");
    }

    const { publicKey } = await obterChavePublica();
    const permissao =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();

    if (permissao !== "granted") {
      throw new Error("Permissão de notificações não concedida.");
    }

    const registration = await obterServiceWorkerAtivo();
    const antiga = await registration.pushManager.getSubscription();

    if (antiga) {
      await antiga.unsubscribe().catch(() => false);
    }

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });

    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      throw new Error("Inscrição push inválida.");
    }

    await registrarPush({
      data: {
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      },
    });
  };

  const ativarPush = async () => {
    setAtivando(true);
    try {
      await renovarAssinaturaPush();
      toast.success("Notificações ativadas neste aparelho.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível ativar as notificações.",
      );
    } finally {
      setAtivando(false);
    }
  };

  const enviarTeste = async () => {
    setTestando(true);
    try {
      // Renova a inscrição antes do teste porque versões antigas do PWA
      // podiam ter deixado uma assinatura vinculada a um worker desregistrado.
      await renovarAssinaturaPush();
      const resultado = await testarPush();
      toast.success(`Teste enviado para ${resultado.sent} aparelho.`);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Falha ao enviar notificação de teste.",
      );
    } finally {
      setTestando(false);
    }
  };

  return (
    <Popover
      onOpenChange={(aberto) => {
        if (aberto) marcarLidas();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative text-white hover:bg-white/10 hover:text-white"
          aria-label="Novos cadastros"
        >
          {novos.length ? (
            <BellRing className="h-5 w-5" />
          ) : (
            <Bell className="h-5 w-5" />
          )}
          {novos.length > 0 && (
            <span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {novos.length > 9 ? "9+" : novos.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,360px)] p-0">
        <div className="border-b p-4">
          <div className="font-semibold">Novos cadastros</div>
          <p className="mt-1 text-xs text-muted-foreground">
            Atualiza automaticamente a cada 30 segundos.
          </p>
        </div>
        <div className="max-h-72 overflow-y-auto">
          {lista.slice(0, 10).map((item) => (
            <button
              key={item.id}
              className="block w-full border-b px-4 py-3 text-left transition-colors hover:bg-muted/60"
              onClick={() => {
                marcarLidas();
                void navigate({
                  to: "/assinantes",
                  search: { cadastro: item.id } as any,
                });
              }}
            >
              <div className="text-sm font-medium">{item.nome}</div>
              <div className="text-xs text-muted-foreground">
                {item.responsavel || "Responsável não informado"} •{" "}
                {new Date(item.created_at).toLocaleString("pt-BR")}
              </div>
            </button>
          ))}
          {!lista.length && (
            <div className="p-4 text-sm text-muted-foreground">
              Nenhum cadastro encontrado.
            </div>
          )}
        </div>
        <div className="space-y-2 p-3">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => void ativarPush()}
            disabled={ativando || testando}
          >
            {ativando ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Smartphone className="h-4 w-4" />
            )}
            Ativar notificações no celular
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => void enviarTeste()}
            disabled={testando || ativando}
          >
            {testando ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Enviar notificação de teste
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
