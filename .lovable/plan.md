# Trocar Meta Pixel para 1779409399534676

## O que fazer

1. Atualizar o segredo `META_PIXEL_ID` de `1596314661941873` para `1779409399534676` (backend).
2. Verificar no navegador que as páginas públicas (ex.: /inicio) carregam o novo ID no `fbq("init", ...)`.

## Por que funciona

- O Pixel do navegador (`src/components/meta-pixel.tsx`) e a Conversions API (`src/lib/meta-capi.server.ts`) leem o mesmo `META_PIXEL_ID` do backend em tempo de execução — sem alteração de código e sem rebuild.
- O `META_CAPI_ACCESS_TOKEN` já existente continuará sendo usado. Atenção: ele precisa pertencer ao mesmo pixel/conta de anúncios do novo ID, senão a CAPI falhará com erro de permissão. Se os eventos de servidor pararem de chegar, será necessário gerar um novo token no Gerenciador de Eventos da Meta.

## Não altera

- Nenhum arquivo de código, eventos, deduplicação ou integração Asaas.
