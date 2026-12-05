import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Store, UtensilsCrossed, Scissors } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const TYPES = [
  { value: "retail", label: "Regular shop", hint: "Sell products", icon: Store },
  { value: "restaurant", label: "Restaurant", hint: "Daily menu by day", icon: UtensilsCrossed },
  { value: "service", label: "Barber / Salon", hint: "Bookings & live queue", icon: Scissors },
];

const StoreTypeSettings = ({ storeId, initialType }: { storeId: string; initialType: string }) => {
  const [type, setType] = useState(initialType);
  const [saving, setSaving] = useState(false);

  const choose = async (next: string) => {
    if (next === type || saving) return;
    setSaving(true);
    const { error } = await supabase.from("stores").update({ store_type: next } as any).eq("id", storeId);
    setSaving(false);
    if (error) return toast.error("Couldn't change your shop type");
    setType(next);
    toast.success("Shop type updated");
    setTimeout(() => window.location.reload(), 600);
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="font-medium">Shop type</p>
        <p className="text-sm text-muted-foreground">Restaurants get a daily menu. Barbers and salons get bookings and a live queue.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {TYPES.map((t) => (
          <button key={t.value} type="button" onClick={() => choose(t.value)} disabled={saving}
            aria-pressed={type === t.value}
            className={cn("flex items-center gap-3 rounded-xl border p-4 text-left transition-colors",
              type === t.value ? "border-primary bg-primary/10" : "border-border hover:border-primary/40")}>
            <t.icon className="h-5 w-5 text-primary" />
            <span><span className="block font-medium">{t.label}</span><span className="text-xs text-muted-foreground">{t.hint}</span></span>
          </button>
        ))}
      </div>
    </div>
  );
};
export default StoreTypeSettings;
