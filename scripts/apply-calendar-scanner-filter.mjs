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
'estado filtro scanner');
}

if (!source.includes('const [calendarioInicioAberto, setCalendarioInicioAberto]')) {
  mustReplace(
`  const [calendarioAberto, setCalendarioAberto] = useState(false);`,
`  const [calendarioAberto, setCalendarioAberto] = useState(false);\n  const [calendarioInicioAberto, setCalendarioInicioAberto] = useState(false);\n  const [calendarioFimAberto, setCalendarioFimAberto] = useState(false);`,
'estados dos calendários separados');
}

if (!source.includes('if (filtroScanner === "com")')) {
  mustReplace(
`        if (filtro === "pagos") return SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        if (filtro === "pendentes") return !SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        return true;\n      });`,
`        if (filtro === "pagos") return SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        if (filtro === "pendentes") return !SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        return true;\n      })\n      .filter((i) => {\n        if (filtroScanner === "com") return Boolean(i.usouScanner);\n        if (filtroScanner === "sem") return !i.usouScanner;\n        return true;\n      });`,
'aplicar filtro scanner');
  source = source.replace(
    '  }, [filtro, lancamentos, range, nomesClientes, nomesEquipe]);',
    '  }, [filtro, filtroScanner, lancamentos, range, nomesClientes, nomesEquipe]);',
  );
}

const blocoInicio = source.indexOf('              <Popover\n                open={calendarioAberto}');
const blocoFim = source.indexOf('              {periodo?.from && (', blocoInicio);
if (blocoInicio < 0 || blocoFim < 0) {
  throw new Error('Bloco atual do calendário não encontrado');
}

const novoCalendario = `              <div className="grid w-full grid-cols-1 gap-2 sm:w-auto sm:grid-cols-2">\n                <Popover open={calendarioInicioAberto} onOpenChange={setCalendarioInicioAberto}>\n                  <PopoverTrigger asChild>\n                    <Button\n                      variant="outline"\n                      className="h-10 w-full justify-start gap-2 border-border/50 bg-background/50 px-3 hover:bg-background sm:w-[190px]"\n                    >\n                      <CalendarDays className="h-4 w-4 shrink-0 text-primary" />\n                      <span className="min-w-0 truncate text-sm font-medium">\n                        {periodo?.from ? \\`Início \\${format(periodo.from, "dd/MM/yyyy")}\\` : "Data de início"}\n                      </span>\n                    </Button>\n                  </PopoverTrigger>\n                  <PopoverContent className="w-auto max-w-[calc(100vw-1.5rem)] p-2" align="start" sideOffset={8}>\n                    <div className="px-2 pb-2 text-sm font-bold text-foreground">Data de início</div>\n                    <Calendar\n                      mode="single"\n                      selected={periodo?.from}\n                      defaultMonth={periodo?.from ?? hoje}\n                      onSelect={(data) => {\n                        if (!data) return;\n                        setPeriodo((atual) => {\n                          const fim = atual?.to;\n                          return { from: data, to: fim && fim.getTime() >= data.getTime() ? fim : data };\n                        });\n                        setCalendarioInicioAberto(false);\n                      }}\n                      locale={ptBR}\n                      className="pointer-events-auto"\n                    />\n                  </PopoverContent>\n                </Popover>\n\n                <Popover open={calendarioFimAberto} onOpenChange={setCalendarioFimAberto}>\n                  <PopoverTrigger asChild>\n                    <Button\n                      variant="outline"\n                      className="h-10 w-full justify-start gap-2 border-border/50 bg-background/50 px-3 hover:bg-background sm:w-[190px]"\n                    >\n                      <CalendarDays className="h-4 w-4 shrink-0 text-primary" />\n                      <span className="min-w-0 truncate text-sm font-medium">\n                        {periodo?.to ? \\`Fim \\${format(periodo.to, "dd/MM/yyyy")}\\` : "Data final"}\n                      </span>\n                    </Button>\n                  </PopoverTrigger>\n                  <PopoverContent className="w-auto max-w-[calc(100vw-1.5rem)] p-2" align="start" sideOffset={8}>\n                    <div className="px-2 pb-2 text-sm font-bold text-foreground">Data final</div>\n                    <Calendar\n                      mode="single"\n                      selected={periodo?.to}\n                      defaultMonth={periodo?.to ?? periodo?.from ?? hoje}\n                      disabled={periodo?.from ? { before: periodo.from } : undefined}\n                      onSelect={(data) => {\n                        if (!data) return;\n                        setPeriodo((atual) => {\n                          const inicio = atual?.from ?? data;\n                          return { from: inicio, to: data };\n                        });\n                        setCalendarioFimAberto(false);\n                      }}\n                      locale={ptBR}\n                      className="pointer-events-auto"\n                    />\n                  </PopoverContent>\n                </Popover>\n              </div>\n\n`;

source = source.slice(0, blocoInicio) + novoCalendario + source.slice(blocoFim);

if (!source.includes('Todos — scanner')) {
  mustReplace(
`              <Select value={filtroStatus} onValueChange={mudarFiltroStatus}>`,
`              <Select value={filtroScanner} onValueChange={(v) => setFiltroScanner(v as "todos" | "com" | "sem")}>\n                <SelectTrigger className="h-10 w-full border-border/50 bg-background/50 focus:bg-background sm:w-[180px]">\n                  <ScanLine className="mr-2 h-4 w-4 text-primary" />\n                  <SelectValue placeholder="Scanner" />\n                </SelectTrigger>\n                <SelectContent>\n                  <SelectItem value="todos">Todos — scanner</SelectItem>\n                  <SelectItem value="com">Usou scanner</SelectItem>\n                  <SelectItem value="sem">Não usou scanner</SelectItem>\n                </SelectContent>\n              </Select>\n\n              <Select value={filtroStatus} onValueChange={mudarFiltroStatus}>`,
'adicionar seletor scanner');
}

fs.writeFileSync(path, source);
console.log('Calendários separados de início/fim e filtro scanner aplicados.');
