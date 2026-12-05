import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/** One RLS-protected catalog stream; never broadcast private receipts or customer data. */
export default function InventorySync() {
  const qc = useQueryClient();
  const { user } = useAuth();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void qc.invalidateQueries({ predicate: (q) => ["pos-products", "all-products", "featured-products", "featured-products-fallback", "recommendations", "product-detail", "store-detail"].includes(String(q.queryKey[0])) });
        window.dispatchEvent(new Event("inventory-updated"));
      }, 150);
    };
    const channel = supabase.channel(`catalog-inventory-${user?.id ?? "visitor"}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "products" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "product_variants" }, refresh)
      .subscribe();
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [qc, user?.id]);
  return null;
}
