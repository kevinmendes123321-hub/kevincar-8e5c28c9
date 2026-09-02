import fs from 'node:fs';

const path = 'src/routes/ordens.tsx';
let source = fs.readFileSync(path, 'utf8');

function replaceOnce(before, after, label) {
  const first = source.indexOf(before);
  if (first === -1) throw new Error(`Trecho não encontrado: ${label}`);
  if (source.indexOf(before, first + before.length) !== -1) {
    throw new Error(`Trecho duplicado: ${label}`);
  }
  source = source.slice(0, first) + after + source.slice(first + before.length);
}

replaceOnce(
`  const [calendarioAberto, setCalendarioAberto] = useState(false);\n  const [rascunho, setRascunho] = useState<DateRange | undefined>(undefined);\n  const [campoData, setCampoData] = useState<\"inicio\" | \"fim\">(\"inicio\");\n  const hoje = useMemo(() => new Date(), []);`,
`  const [calendarioAberto, setCalendarioAberto] = useState(false);\n  const [rascunho, setRascunho] = useState<DateRange | undefined>(undefined);\n  const hoje = useMemo(() => new Date(), []);`,
'estado do calendário',
);

replaceOnce(
`  const [filtro, setFiltro] = useState<Filtro>(() => {\n    if (search.pago === \"sim\") return \"pagos\";\n    if (search.pago === \"nao\") return \"pendentes\";\n    return \"todos\";\n  });`,
`  const [filtro, setFiltro] = useState<Filtro>(() => {\n    if (search.pago === \"sim\") return \"pagos\";\n    if (search.pago === \"nao\") return \"pendentes\";\n    return \"todos\";\n  });\n  const [filtroScanner, setFiltroScanner] = useState<\"todos\" | \"com\" | \"sem\">(\"todos\");`,
'estado do filtro scanner',
);

replaceOnce(
`        if (filtro === \"pagos\") return SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        if (filtro === \"pendentes\") return !SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        return true;\n      });\n\n    if (!range) return todos;`,
`        if (filtro === \"pagos\") return SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        if (filtro === \"pendentes\") return !SITUACOES_QUITADAS.includes(i.situacao_pagamento);\n        return true;\n      })\n      .filter((i) => {\n        if (filtroScanner === \"com\") return Boolean(i.usouScanner);\n        if (filtroScanner === \"sem\") return !i.usouScanner;\n        return true;\n      });\n\n    if (!range) return todos;`,
'aplicação do filtro scanner',
);

replaceOnce(
`  }, [filtro, lancamentos, range, nomesClientes, nomesEquipe]);`,
`  }, [filtro, filtroScanner, lancamentos, range, nomesClientes, nomesEquipe]);`,
'dependências do filtro scanner',
);

const startFunction = `  function selecionarData(data: Date | undefined) {`;
const endFunction = `\n  function aplicarPeriodo(de: Date, ate: Date) {`;
const startIndex = source.indexOf(startFunction);
const endIndex = source.indexOf(endFunction, startIndex);
if (startIndex === -1 || endIndex === -1) throw new Error('Função selecionarData não encontrada');
source = source.slice(0, startIndex) + source.slice(endIndex + 1);

replaceOnce(
`                onOpenChange={(aberto) => {\n                  setCalendarioAberto(aberto);\n                  if (aberto) setCampoData(\"inicio\");\n                  else setRascunho(undefined);\n                }}`,
`                onOpenChange={(aberto) => {\n                  setCalendarioAberto(aberto);\n                  if (aberto) setRascunho(periodo);\n                  else setRascunho(undefined);\n                }}`,
'abertura do calendário',
);

replaceOnce(
`                <PopoverContent className=\"w-auto p-0\" align=\"start\">`,
`                <PopoverContent\n                  className=\"max-h-[82vh] w-[calc(100vw-1.5rem)] max-w-[42rem] overflow-y-auto overflow-x-hidden p-0 sm:w-auto\"\n                  align=\"center\"\n                  sideOffset={8}\n                >`,
'popover responsivo',
);

replaceOnce(
`                  <Calendar\n                    mode=\"single\"\n                    defaultMonth={(campoData === \"inicio\" ? selecionado?.from : selecionado?.to) ?? hoje}\n                    selected={campoData === \"inicio\" ? selecionado?.from : selecionado?.to}\n                    onSelect={(data) => selecionarData(data)}\n                    numberOfMonths={1}\n                    locale={ptBR}\n                    className=\"pointer-events-auto\"\n                  />`,
`                  <div className=\"border-b p-3\">\n                    <div className=\"mb-3 grid grid-cols-2 gap-2\">\n                      <div className=\"rounded-xl border bg-muted/20 px-3 py-2\">\n                        <p className=\"text-[10px] font-bold uppercase tracking-wider text-muted-foreground\">Data inicial</p>\n                        <p className=\"mt-0.5 text-sm font-semibold text-foreground\">\n                          {selecionado?.from ? format(selecionado.from, \"dd/MM/yyyy\") : \"Selecione\"}\n                        </p>\n                      </div>\n                      <div className=\"rounded-xl border bg-muted/20 px-3 py-2\">\n                        <p className=\"text-[10px] font-bold uppercase tracking-wider text-muted-foreground\">Data final</p>\n                        <p className=\"mt-0.5 text-sm font-semibold text-foreground\">\n                          {selecionado?.to ? format(selecionado.to, \"dd/MM/yyyy\") : \"Selecione\"}\n                        </p>\n                      </div>\n                    </div>\n                    <Calendar\n                      mode=\"range\"\n                      defaultMonth={selecionado?.from ?? hoje}\n                      selected={selecionado}\n                      onSelect={setRascunho}\n                      numberOfMonths={2}\n                      locale={ptBR}\n                      className=\"pointer-events-auto mx-auto\"\n                      classNames={{ months: \"flex flex-col gap-4 sm:flex-row\" }}\n                    />\n                  </div>`,
'dois calendários do período',
);

replaceOnce(
`              <Select value={filtroStatus} onValueChange={mudarFiltroStatus}>`,
`              <Select\n                value={filtroScanner}\n                onValueChange={(v) => setFiltroScanner(v as \"todos\" | \"com\" | \"sem\")}\n              >\n                <SelectTrigger className=\"h-10 w-[170px] border-border/50 bg-background/50 focus:bg-background\">\n                  <ScanLine className=\"mr-2 h-4 w-4 text-primary\" />\n                  <SelectValue placeholder=\"Scanner\" />\n                </SelectTrigger>\n                <SelectContent>\n                  <SelectItem value=\"todos\">Todos — scanner</SelectItem>\n                  <SelectItem value=\"com\">Usou scanner</SelectItem>\n                  <SelectItem value=\"sem\">Não usou scanner</SelectItem>\n                </SelectContent>\n              </Select>\n\n              <Select value={filtroStatus} onValueChange={mudarFiltroStatus}>`,
'controle visual do filtro scanner',
);

fs.writeFileSync(path, source);
console.log('Filtro de período e scanner aplicado com sucesso.');
