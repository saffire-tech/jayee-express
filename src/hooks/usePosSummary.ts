import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { posSummarySchema } from "@/lib/posData";

export function usePosSummary(storeId?: string) {
  const qc = useQueryClient();
  const summary = useQuery({
    queryKey: ["pos-sales-summary", storeId], enabled: !!storeId,
    queryFn: async () => {
      if (!storeId) throw new Error("Store is required");
      const { data, error } = await supabase.rpc("pos_sales_summary", { _store_id: storeId });
      if (error) throw error;
      return posSummarySchema.parse(data);
    },
    refetchInterval: 60000,
  });
  useEffect(() => {
    if (!storeId) return;
    const channel = supabase.channel(`pos-sales-${storeId}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "pos_sales", filter: `store_id=eq.${storeId}` }, () => {
        void qc.invalidateQueries({ queryKey: ["pos-sales-summary", storeId] });
        void qc.invalidateQueries({ queryKey: ["pos-sales", storeId] });
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [storeId, qc]);
  return summary;
}
