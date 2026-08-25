/**
 * Templates HTML dos e-mails do app (Gestor Pro).
 * Puro: sem acesso a rede/banco, pode ser importado em qualquer lugar.
 */

const AZUL = "#2563EB";
const NAVY = "#0F172A";
const CINZA = "#475569";

const escapar = (v: unknown): string =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const moeda = (v?: number | null) =>
  typeof v === "number"
    ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    : null;

const dataHora = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
};

export type EmailMontado = { assunto: string; html: string; texto: string };

type Bloco = { rotulo: string; valor: string | null | undefined };

function layout(opts: {
  titulo: string;
  preheader: string;
  intro: string;
  blocos?: Bloco[];
  destaque?: { rotulo: string; valor: string } | null;
  cta?: { texto: string; url: string } | null;
  rodape?: string;
  remetenteNome?: string;
}): string {
  const linhas = (opts.blocos ?? [])
    .filter((b) => b.valor !== null && b.valor !== undefined && String(b.valor).trim() !== "")
    .map(
      (b) => `<tr>
        <td style="padding:6px 0;color:${CINZA};font-size:14px;">${escapar(b.rotulo)}</td>
        <td style="padding:6px 0;color:${NAVY};font-size:14px;font-weight:600;text-align:right;">${escapar(b.valor)}</td>
      </tr>`,
    )
    .join("");

  const destaque = opts.destaque
    ? `<div style="margin:20px 0;padding:16px;border-radius:12px;background:#EFF6FF;border:1px solid #BFDBFE;">
        <div style="color:${CINZA};font-size:12px;text-transform:uppercase;letter-spacing:.04em;">${escapar(opts.destaque.rotulo)}</div>
        <div style="color:${NAVY};font-size:22px;font-weight:700;margin-top:4px;">${escapar(opts.destaque.valor)}</div>
      </div>`
    : "";

  const cta = opts.cta
    ? `<div style="margin:24px 0 8px;">
        <a href="${escapar(opts.cta.url)}" style="display:inline-block;background:${AZUL};color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:15px;font-weight:600;">${escapar(opts.cta.texto)}</a>
      </div>`
    : "";

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${escapar(opts.titulo)}</title></head>
<body style="margin:0;padding:0;background:#ffffff;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapar(opts.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;border:1px solid #E2E8F0;overflow:hidden;">
        <tr><td style="background:${NAVY};padding:18px 24px;">
          <span style="color:#ffffff;font-size:16px;font-weight:700;letter-spacing:.02em;">${escapar(opts.remetenteNome || "Gestor Pro")}</span>
        </td></tr>
        <tr><td style="padding:24px;">
          <h1 style="margin:0 0 12px;color:${NAVY};font-size:20px;line-height:1.3;">${escapar(opts.titulo)}</h1>
          <p style="margin:0;color:${CINZA};font-size:15px;line-height:1.6;">${escapar(opts.intro)}</p>
          ${destaque}
          ${linhas ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;border-top:1px solid #E2E8F0;">${linhas}</table>` : ""}
          ${cta}
          ${opts.rodape ? `<p style="margin:20px 0 0;color:${CINZA};font-size:13px;line-height:1.6;">${escapar(opts.rodape)}</p>` : ""}
        </td></tr>
        <tr><td style="padding:16px 24px;background:#F8FAFC;border-top:1px solid #E2E8F0;color:#94A3B8;font-size:12px;">
          Enviado automaticamente pelo Gestor Pro. Não responda a este e-mail.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

const semTags = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const montar = (assunto: string, html: string): EmailMontado => ({
  assunto,
  html,
  texto: semTags(html),
});

/* ---------------------------------- Cadastro --------------------------------- */

export function emailBoasVindas(d: {
  nome: string;
  empresa: string;
  diasTeste: number;
  url?: string | null;
}): EmailMontado {
  const primeiro = d.nome.split(/\s+/)[0] || d.nome;
  return montar(
    "Bem-vindo ao Gestor Pro",
    layout({
      titulo: `Boas-vindas, ${primeiro}!`,
      preheader: `Sua conta da ${d.empresa} está pronta no Gestor Pro.`,
      intro: `A conta da ${d.empresa} foi criada com sucesso. Você já pode cadastrar clientes, abrir lançamentos e organizar a agenda.`,
      destaque: { rotulo: "Teste grátis", valor: `${d.diasTeste} dias com todos os recursos` },
      blocos: [
        { rotulo: "Empresa", valor: d.empresa },
        { rotulo: "Responsável", valor: d.nome },
      ],
      cta: d.url ? { texto: "Acessar o Gestor Pro", url: d.url } : null,
      rodape: "Qualquer dúvida, é só chamar o suporte pelo painel.",
    }),
  );
}

/* ------------------------------------ OS ------------------------------------- */

export type TipoEmailOS = "criada" | "concluida";

export function emailOS(
  tipo: TipoEmailOS,
  d: {
    empresa: string;
    cliente?: string | null;
    numero?: string | number | null;
    item?: string | null;
    placa?: string | null;
    servico?: string | null;
    total?: number | null;
    link?: string | null;
  },
): EmailMontado {
  const ref = d.numero ? `#${d.numero}` : "";
  const criada = tipo === "criada";
  const titulo = criada
    ? `Serviço registrado ${ref}`.trim()
    : `Serviço concluído ${ref}`.trim();
  return montar(
    `${d.empresa} · ${titulo}`,
    layout({
      remetenteNome: d.empresa,
      titulo,
      preheader: criada
        ? "Recebemos seu veículo/item e abrimos o atendimento."
        : "Seu serviço foi finalizado e está liberado.",
      intro: criada
        ? `${d.cliente ? `Olá, ${d.cliente}! ` : ""}Registramos seu atendimento na ${d.empresa}. Assim que houver novidades, avisamos por aqui.`
        : `${d.cliente ? `Olá, ${d.cliente}! ` : ""}Seu serviço na ${d.empresa} foi concluído. Obrigado pela confiança!`,
      destaque: typeof d.total === "number" ? { rotulo: "Total", valor: moeda(d.total)! } : null,
      blocos: [
        { rotulo: "Item / veículo", valor: d.item },
        { rotulo: "Placa", valor: d.placa },
        { rotulo: "Serviço", valor: d.servico },
      ],
      cta: d.link ? { texto: "Acompanhar serviço", url: d.link } : null,
    }),
  );
}

/* ---------------------------------- Agenda ---------------------------------- */

export function emailLembreteAgenda(d: {
  empresa: string;
  cliente?: string | null;
  titulo: string;
  item?: string | null;
  inicio: string;
  endereco?: string | null;
  link?: string | null;
}): EmailMontado {
  const quando = dataHora(d.inicio);
  return montar(
    `${d.empresa} · Lembrete do seu horário`,
    layout({
      remetenteNome: d.empresa,
      titulo: "Lembrete do seu horário",
      preheader: quando ? `Seu horário é em ${quando}.` : "Confirme seu horário.",
      intro: `${d.cliente ? `Olá, ${d.cliente}! ` : ""}Passando para lembrar do seu horário na ${d.empresa}. Podemos confirmar sua presença?`,
      destaque: quando ? { rotulo: "Data e hora", valor: quando } : null,
      blocos: [
        { rotulo: "Serviço", valor: d.titulo },
        { rotulo: "Item / veículo", valor: d.item },
        { rotulo: "Endereço", valor: d.endereco },
      ],
      cta: d.link ? { texto: "Confirmar ou cancelar", url: d.link } : null,
    }),
  );
}

/* -------------------------------- Assinatura -------------------------------- */

export type TipoEmailAssinatura = "confirmado" | "vencido" | "estornado";

export function emailAssinatura(
  tipo: TipoEmailAssinatura,
  d: {
    empresa: string;
    plano?: string | null;
    periodo?: string | null;
    valor?: number | null;
    validoAte?: string | null;
    url?: string | null;
  },
): EmailMontado {
  const base = {
    confirmado: {
      titulo: "Pagamento confirmado",
      intro: `Recebemos o pagamento da assinatura da ${d.empresa}. Seu acesso está liberado.`,
      cta: "Ver meu plano",
    },
    vencido: {
      titulo: "Pagamento em atraso",
      intro: `Não identificamos o pagamento da assinatura da ${d.empresa}. Para não perder o acesso, regularize a cobrança.`,
      cta: "Regularizar pagamento",
    },
    estornado: {
      titulo: "Pagamento estornado",
      intro: `O pagamento da assinatura da ${d.empresa} foi estornado. O acesso aos recursos pagos foi suspenso, mas seus dados continuam salvos.`,
      cta: "Assinar novamente",
    },
  }[tipo];

  return montar(
    `Gestor Pro · ${base.titulo}`,
    layout({
      titulo: base.titulo,
      preheader: base.intro,
      intro: base.intro,
      destaque: typeof d.valor === "number" ? { rotulo: "Valor", valor: moeda(d.valor)! } : null,
      blocos: [
        { rotulo: "Plano", valor: d.plano },
        { rotulo: "Período", valor: d.periodo },
        { rotulo: "Válido até", valor: d.validoAte },
      ],
      cta: d.url ? { texto: base.cta, url: d.url } : null,
      rodape: "Seus dados nunca são apagados em caso de atraso ou cancelamento.",
    }),
  );
}
