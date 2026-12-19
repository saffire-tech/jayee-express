import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { scsDate } from "@/lib/scs";
export default function ScsSummary({ storeId }: { storeId: string }) {
  const [history, setHistory] = useState(false);
  const qc = useQueryClient();
  const {
    data = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["scs-sales", storeId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("scs_sales_summary", {
        _store_id: storeId,
      });
      if (error) throw error;
      return data as {
        day: string;
        orders: number;
        pending: number;
        revenue: number;
      }[];
    },
  });
  useEffect(() => {
    const channel = supabase
      .channel(`scs-sales-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `store_id=eq.${storeId}`,
        },
        () => qc.invalidateQueries({ queryKey: ["scs-sales", storeId] }),
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `store_id=eq.${storeId}`,
        },
        () => qc.invalidateQueries({ queryKey: ["scs-sales", storeId] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeId, qc]);
  const today = data.find((d) => d.day === scsDate());
  return (
    <section className="rounded-2xl border bg-card p-5 space-y-4 mb-6">
      <div className="flex flex-wrap justify-between gap-3">
        <h2 className="text-xl font-bold">SCS today</h2>
        <Button variant="outline" onClick={() => setHistory(!history)}>
          Revenue history
        </Button>
      </div>
      {isLoading ? (
        <p>Loading SCS totals…</p>
      ) : error ? (
        <p role="alert">Could not load SCS totals.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              ["Meal revenue", `GH¢${Number(today?.revenue || 0).toFixed(2)}`],
              ["Total orders", today?.orders || 0],
              ["Pending orders", today?.pending || 0],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-muted/40 p-4">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="text-2xl font-bold">{value}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Meal revenue counts paid, non-cancelled orders. The 3% charge is
            excluded.
          </p>
          {history && (
            <div className="space-y-2">
              {data.length ? (
                data.map((d) => (
                  <div
                    key={d.day}
                    className="flex flex-wrap justify-between border-b py-2 gap-2"
                  >
                    <span>{d.day}</span>
                    <span>
                      {d.orders} orders · GH¢{Number(d.revenue).toFixed(2)}
                    </span>
                  </div>
                ))
              ) : (
                <p>No SCS revenue history yet.</p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
