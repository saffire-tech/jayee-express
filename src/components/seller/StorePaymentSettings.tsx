import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Wallet } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

/** Shop owner's choice: take payment in the app, or let customers pay the shop's MoMo directly. */
const StorePaymentSettings = ({ storeId, initialEnabled }: { storeId: string; initialEnabled: boolean }) => {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [saving, setSaving] = useState(false);
  const { country } = useAuth();

  const toggle = async (next: boolean) => {
    setSaving(true);
    if (!next) {
      const { data } = await supabase.rpc("get_my_store_payout", { _store_id: storeId });
      const row = Array.isArray(data) ? data[0] : null;
      if (!row?.momo_number) {
        setSaving(false);
        toast.error("Add your mobile money number in the Wallet tab first, so customers know where to pay.");
        return;
      }
    }
    const { error } = await supabase.from("stores").update({ online_payment_enabled: next } as any).eq("id", storeId);
    setSaving(false);
    if (error) { toast.error("Couldn't update payment setting"); return; }
    setEnabled(next);
    toast.success(next ? "Customers will pay in the app" : "Customers will pay your mobile money number directly");
  };

  // Kenyan shops are always paid directly; there is no in-app customer payment in Kenya.
  if (country === "KE") {
    return (
      <div className="rounded-xl border border-border p-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Wallet className="h-4 w-4 text-primary" /> Customers pay you directly
        </h3>
        <p className="text-sm text-muted-foreground">
          After you confirm an order, the customer sees your M-Pesa or Airtel Money number and pays you directly. Add your number in the Wallet tab.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border p-4 flex items-center justify-between gap-4">
      <div>
        <h3 className="font-semibold flex items-center gap-2">
          <Wallet className="h-4 w-4 text-primary" /> Accept payment in the app
        </h3>
        <p className="text-sm text-muted-foreground">
          {enabled
            ? "Customers pay at checkout and the money goes to your wallet."
            : "Off — after you confirm an order, the customer sees your MoMo number and pays you directly."}
        </p>
      </div>
      <Switch checked={enabled} disabled={saving} onCheckedChange={toggle} aria-label="Accept payment in the app" />
    </div>
  );
};

export default StorePaymentSettings;
