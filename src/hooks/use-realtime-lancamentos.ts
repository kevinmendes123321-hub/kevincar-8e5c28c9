import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { invalidarLancamentos } from "@/lib/dashboard-cache";
import { supabase } from "@/integrations/supabase/client";

/**
 * Mantém o Dashboard (e demais telas) sincronizados com a tabela de
 * lançamentos em tempo real: qualquer inserção/edição/exclusão invalida
 * as queries dependentes, sem precisar recarregar a página.
 */
export function useRealtimeLancamentos() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const invalidar = () => invalidarLancamentos(queryClient);

    const channel = supabase
      .channel("realtime-lancamentos")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lancamentos" },
        invalidar,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lancamento_itens" },
        invalidar,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
}
