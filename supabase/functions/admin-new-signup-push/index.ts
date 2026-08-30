import webpush from "npm:web-push@3.6.7";

type PushSubscriptionRow = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

type PushConfigRow = {
  vapid_public: string;
  vapid_private: string;
  subject: string;
  internal_secret: string | null;
};

const jsonHeaders = { "Content-Type": "application/json" };

Deno.serve(async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: jsonHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRole) {
      throw new Error("Supabase service credentials are unavailable.");
    }

    const restHeaders: Record<string, string> = {
      apikey: serviceRole,
      Accept: "application/json",
    };
    if (!serviceRole.startsWith("sb_secret_")) {
      restHeaders.Authorization = `Bearer ${serviceRole}`;
    }

    const configResponse = await fetch(
      `${supabaseUrl}/rest/v1/admin_push_settings?select=vapid_public,vapid_private,subject,internal_secret&id=eq.true&limit=1`,
      { headers: restHeaders },
    );
    if (!configResponse.ok) throw new Error(`Push config failed: ${configResponse.status}`);

    const configs = (await configResponse.json()) as PushConfigRow[];
    const config = configs[0];
    if (!config?.internal_secret) throw new Error("Web Push is not configured.");

    if (req.headers.get("x-admin-push-secret") !== config.internal_secret) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: jsonHeaders });
    }

    const subscriptionsResponse = await fetch(
      `${supabaseUrl}/rest/v1/admin_push_subscriptions?select=endpoint,p256dh,auth`,
      { headers: restHeaders },
    );
    if (!subscriptionsResponse.ok) throw new Error(`Push subscriptions failed: ${subscriptionsResponse.status}`);

    const subscriptions = (await subscriptionsResponse.json()) as PushSubscriptionRow[];
    const body = await req.json().catch(() => ({}));
    const empresa = String(body?.empresa || "Nova empresa").slice(0, 120);
    const responsavel = String(body?.responsavel || "Novo cliente").slice(0, 120);
    const organizationId = String(body?.organizationId || "").slice(0, 80);

    webpush.setVapidDetails(config.subject, config.vapid_public, config.vapid_private);

    const payload = JSON.stringify({
      title: "Novo cadastro no Gestor Pro",
      body: `${responsavel} acabou de se cadastrar • ${empresa}`,
      icon: "/icon-192.png",
      badge: "/favicon.png",
      tag: organizationId ? `cadastro-${organizationId}` : `cadastro-${Date.now()}`,
      url: organizationId ? `/assinantes?cadastro=${encodeURIComponent(organizationId)}` : "/assinantes",
    });

    let sent = 0;
    let removed = 0;
    let failed = 0;

    for (const item of subscriptions) {
      try {
        await webpush.sendNotification(
          { endpoint: item.endpoint, keys: { p256dh: item.p256dh, auth: item.auth } },
          payload,
          { TTL: 120, urgency: "high" },
        );
        sent += 1;
      } catch (error: any) {
        const statusCode = Number(error?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          const deleteUrl = `${supabaseUrl}/rest/v1/admin_push_subscriptions?endpoint=eq.${encodeURIComponent(item.endpoint)}`;
          const deleteResponse = await fetch(deleteUrl, { method: "DELETE", headers: restHeaders });
          if (deleteResponse.ok) removed += 1;
          continue;
        }
        failed += 1;
        console.error("[admin-push] send failed", statusCode || error?.message || error);
      }
    }

    return new Response(JSON.stringify({ ok: true, sent, removed, failed }), { status: 200, headers: jsonHeaders });
  } catch (error) {
    console.error("[admin-push] fatal", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Push failed" }), { status: 500, headers: jsonHeaders });
  }
});
