import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { fetchStoreRiders, type StoreRider } from "./StoreDeliverySettings";

interface Props {
  orderId: string;
  storeId: string;
  currentRiderId: string | null;
  deliveryStatus: string | null;
  onAssigned?: (riderId: string, suggestedFee: number) => void;
}

const AssignRider = ({ orderId, storeId, currentRiderId, deliveryStatus, onAssigned }: Props) => {
  const [riders, setRiders] = useState<StoreRider[]>([]);
  const [selected, setSelected] = useState<string>(currentRiderId || "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchStoreRiders(storeId).then((r) => setRiders(r.filter((x) => x.status === "active"))).catch(() => {});
  }, [storeId]);

  const locked = !!deliveryStatus && ["picked_up", "in_transit", "delivered", "confirmed"].includes(deliveryStatus);
  if (locked) return null;

  const assign = async () => {
    if (!selected) return;
    setBusy(true);
    const { data, error } = await (supabase.rpc as any)("assign_order_rider", { _order_id: orderId, _rider_id: selected });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Rider assigned and notified");
    onAssigned?.(selected, Number((data as any)?.suggested_fee ?? 0));
  };

  if (riders.length === 0) {
    return <p className="text-xs text-muted-foreground">Invite riders in Store Settings → My Riders to assign this delivery.</p>;
  }

  return (
    <div className="flex gap-2 pt-2">
      <Select value={selected} onValueChange={setSelected}>
        <SelectTrigger className="flex-1" aria-label="Choose rider">
          <SelectValue placeholder="Choose a rider" />
        </SelectTrigger>
        <SelectContent>
          {riders.map((r) => (
            <SelectItem key={r.rider_user_id} value={r.rider_user_id} disabled={!r.subscription_active}>
              {r.full_name || "Rider"}{!r.subscription_active ? " (inactive)" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="button" onClick={assign} disabled={busy || !selected || selected === currentRiderId}>
        {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
        {currentRiderId ? "Reassign" : "Assign rider"}
      </Button>
    </div>
  );
};

export default AssignRider;
