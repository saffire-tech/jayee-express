import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Loader2, Truck, UserPlus, X } from "lucide-react";
import { toast } from "sonner";

export interface StoreRider {
  id: string;
  rider_user_id: string;
  status: string;
  full_name: string | null;
  phone: string | null;
  subscription_active: boolean;
}

export async function fetchStoreRiders(storeId: string): Promise<StoreRider[]> {
  const { data, error } = await (supabase.rpc as any)("list_store_riders", { _store_id: storeId });
  if (error) throw error;
  return (data || []) as StoreRider[];
}

const StoreDeliverySettings = ({ storeId, initialEnabled }: { storeId: string; initialEnabled: boolean }) => {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [saving, setSaving] = useState(false);
  const [riders, setRiders] = useState<StoreRider[]>([]);
  const [loading, setLoading] = useState(true);
  const [contact, setContact] = useState("");
  const [inviting, setInviting] = useState(false);

  const load = async () => {
    try {
      setRiders(await fetchStoreRiders(storeId));
    } catch {
      toast.error("Couldn't load your riders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [storeId]);

  const toggle = async (next: boolean) => {
    setSaving(true);
    const { error } = await supabase.from("stores").update({ delivery_enabled: next } as any).eq("id", storeId);
    setSaving(false);
    if (error) { toast.error("Couldn't update delivery setting"); return; }
    setEnabled(next);
    toast.success(next ? "Delivery turned on" : "Delivery off — customers will see pickup only");
  };

  const invite = async () => {
    if (!contact.trim()) return;
    setInviting(true);
    const { error } = await (supabase.rpc as any)("invite_rider", { _store_id: storeId, _contact: contact.trim() });
    setInviting(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Invite sent");
    setContact("");
    load();
  };

  const remove = async (id: string) => {
    const { error } = await (supabase.rpc as any)("remove_store_rider", { _id: id });
    if (error) { toast.error(error.message); return; }
    setRiders((r) => r.filter((x) => x.id !== id));
  };

  return (
    <div className="space-y-4 rounded-xl border border-border p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold flex items-center gap-2">
            <Truck className="h-4 w-4 text-primary" /> Delivery service
          </h3>
          <p className="text-sm text-muted-foreground">
            {enabled ? "Customers can choose delivery by your riders." : "Off — checkout shows pickup only."}
          </p>
        </div>
        <Switch checked={enabled} disabled={saving} onCheckedChange={toggle} aria-label="Delivery service" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="rider-contact">My Riders — invite by email or phone</Label>
        <div className="flex gap-2">
          <Input
            id="rider-contact"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="rider@email.com or 024 000 0000"
          />
          <Button type="button" onClick={invite} disabled={inviting || !contact.trim()}>
            {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            <span className="ml-1">Invite</span>
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">The rider needs an account on the app and must accept your invite.</p>
      </div>

      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      ) : riders.length === 0 ? (
        <p className="text-sm text-muted-foreground">No riders yet.</p>
      ) : (
        <ul className="space-y-2">
          {riders.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 p-3 text-sm">
              <div>
                <p className="font-medium">{r.full_name || "Rider"}</p>
                {r.phone && <p className="text-xs text-muted-foreground">{r.phone}</p>}
              </div>
              <div className="flex items-center gap-2">
                {r.status === "invited" ? (
                  <Badge variant="outline">Invite pending</Badge>
                ) : r.subscription_active ? (
                  <Badge variant="outline" className="border-green-600 text-green-600">Active</Badge>
                ) : (
                  <Badge variant="destructive">Subscription unpaid</Badge>
                )}
                <Button type="button" size="icon" variant="ghost" onClick={() => remove(r.id)} aria-label="Remove rider">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default StoreDeliverySettings;
