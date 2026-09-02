import fs from 'node:fs';

const path = 'src/routes/ordens.tsx';
let source = fs.readFileSync(path, 'utf8');

function mustReplace(before, after, label) {
  if (!source.includes(before)) throw new Error(`Trecho não encontrado: ${label}`);
  source = source.replace(before, after);
}

if (!source.includes('const [filtroScanner, setFiltroScanner]')) {
  mustReplace(
`  const [filtro, setFiltro] = useState<Filtro>(() => {\n    if (search.pago === "sim") return "pagos";\n    if (search.pago === "nao") return "pendentes";\n    return "todos";\n  });`,
`  const [filtro, setFiltro] = useState<Filtro>(() => {\n    if (search.pago === "sim") return "pagos";\n    if (search.pago === "nao") return "pendentes";\n    return "todos";\n  });\n  const [filtroScanner, setFiltroScanner] = useState<"todos" | "com" | "sem">("todos");`,
'criar estado filtro scanner');
}

if (source.includes('const [campoData, setCampoData]')) {
  source = source.replace('  const [campoData, setCampoData] = useState<"inicio" | "fim">("inicio");\n', '');
}

if (!source.includes('if (filtroScanner === "com")')) {
  mustReplace(
`        if (filtro === "pagos") return SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        if (filtro === "pendentes") return !SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        return true;\n      });`,
`        if (filtro === "pagos") return SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        if (filtro === "pendentes") return !SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        return true;\n      })\n      .filter((i) => {\n        if (filtroScanner === "com") return Boolean(i.usouScanner);\n        if (filtroScanner === "sem") return !i.usouScanner;\n        return true;\n      });`,
'aplicar filtro scanner');
  source = source.replace('  }, [filtro, lancamentos, range, nomesClientes, nomesEquipe]);', '  }, [filtro, filtroScanner, lancamentos, range, nomesClientes, nomesEquipe]);');
}

const selectStart = '  function selecionarData(data: Date | undefined) {';
const applyStart = '  function aplicarPeriodo(de: Date, ate: Date) {';
if (source.includes(selectStart)) {
  const a = source.indexOf(selectStart);
  const b = source.indexOf(applyStart, a);
  if (b < 0) throw new Error('Fim da função selecionarData não encontrado');
  source = source.slice(0, a) + source.slice(b);
}

source = source.replace(
`                onOpenChange={(aberto) => {\n                  setCalendarioAberto(aberto);\n                  if (aberto) setCampoData("inicio");\n                  else setRascunho(undefined);\n                }}`,
`                onOpenChange={(aberto) => {\n                  setCalendarioAberto(aberto);\n                  if (aberto) setRascunho(periodo);\n                  else setRascunho(undefined);\n                }}`
);

source = source.replace(
`                <PopoverContent className="w-auto p-0" align="start">`,
`                <PopoverContent className="max-h-[85vh] w-[calc(100vw-1.5rem)] max-w-[44rem] overflow-y-auto overflow-x-hidden p-0 sm:w-auto" align="center" sideOffset={8}>`
);

if (source.includes('mode="single"') && source.includes('numberOfMonths={1}')) {
  const old = `                  <Calendar\n                    mode="single"\n                    defaultMonth={(campoData === "inicio" ? selecionado?.from : selecionado?.to) ?? hoje}\n                    selected={campoData === "inicio" ? selecionado?.from : selecionado?.to}\n                    onSelect={(data) => selecionarData(data)}\n                    numberOfMonths={1}\n                    locale={ptBR}\n                    className="pointer-events-auto"\n                  />`;
  const replacement = `                  <div className="border-b p-3">\n                    <div className="mb-3 grid grid-cols-2 gap-2">\n                      <div className="rounded-xl border bg-muted/20 px-3 py-2">\n                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Data inicial</p>\n                        <p className="mt-0.5 text-sm font-semibold text-foreground">{selecionado?.from ? format(selecionado.from, "dd/MM/yyyy") : "Selecione"}</p>\n                      </div>\n                      <div className="rounded-xl border bg-muted/20 px-3 py-2">\n                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Data final</p>\n                        <p className="mt-0.5 text-sm font-semibold text-foreground">{selecionado?.to ? format(selecionado.to, "dd/MM/yyyy") : "Selecione"}</p>\n                      </div>\n                    </div>\n                    <Calendar\n                      mode="range"\n                      defaultMonth={selecionado?.from ?? hoje}\n                      selected={selecionado}\n                      onSelect={setRascunho}\n                      numberOfMonths={2}\n                      locale={ptBR}\n                      className="pointer-events-auto mx-auto"\n                      classNames={{ months: "flex flex-col gap-4 sm:flex-row" }}\n                    />\n                  </div>`;
  mustReplace(old, replacement, 'trocar calendário simples por período');
}

if (!source.includes('Todos — scanner')) {
  mustReplace(
`              <Select value={filtroStatus} onValueChange={mudarFiltroStatus}>`,
`              <Select value={filtroScanner} onValueChange={(v) => setFiltroScanner(v as "todos" | "com" | "sem")}>\n                <SelectTrigger className="h-10 w-[180px] border-border/50 bg-background/50 focus:bg-background">\n                  <ScanLine className="mr-2 h-4 w-4 text-primary" />\n                  <SelectValue placeholder="Scanner" />\n                </SelectTrigger>\n                <SelectContent>\n                  <SelectItem value="todos">Todos — scanner</SelectItem>\n                  <SelectItem value="com">Usou scanner</SelectItem>\n                  <SelectItem value="sem">Não usou scanner</SelectItem>\n                </SelectContent>\n              </Select>\n\n              <Select value={filtroStatus} onValueChange={mudarFiltroStatus}>`,
'adicionar seletor scanner');
}

fs.writeFileSync(path, source);
console.log('Calendário de período e filtro scanner aplicados.');
