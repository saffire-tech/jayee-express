import { useEffect, useState } from "react";
import { Loader2, LockKeyhole, Store, UtensilsCrossed, Scissors } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TYPES = [
  { value: "retail", label: "Regular shop", hint: "Sell products", icon: Store },
  { value: "restaurant", label: "Restaurant", hint: "Daily menu by day", icon: UtensilsCrossed },
  { value: "service", label: "Service provider", hint: "Bookings & live queue", icon: Scissors },
];

interface StoreTypeSettingsProps {
  initialType: string;
  initialLocked: boolean;
  onSave: (type: string) => Promise<void>;
}

const StoreTypeSettings = ({ initialType, initialLocked, onSave }: StoreTypeSettingsProps) => {
  const [type, setType] = useState(initialType);
  const [locked, setLocked] = useState(initialLocked);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setType(initialType);
    setLocked(initialLocked);
  }, [initialType, initialLocked]);

  const save = async () => {
    if (locked || saving) return;
    setSaving(true);
    try {
      await onSave(type);
      setLocked(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again.";
      toast.error(`Couldn't save your shop type. ${message}`);
    } finally {
      setSaving(false);
    }
  };

  const selected = TYPES.find((item) => item.value === type) || TYPES[0]!;

  if (locked) {
    const Icon = selected.icon;
    return (
      <div className="rounded-xl border border-border p-4">
        <div className="flex items-center gap-3">
          <Icon className="h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">Shop type: {selected.label}</p>
            <p className="text-sm text-muted-foreground">This choice is locked and cannot be changed.</p>
          </div>
          <LockKeyhole className="h-5 w-5 shrink-0 text-muted-foreground" aria-label="Shop type locked" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <div>
        <p className="font-medium">Choose your shop type</p>
        <p className="text-sm text-muted-foreground">Restaurants get a daily menu. Service providers get bookings and a live queue.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {TYPES.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setType(item.value)}
            disabled={saving}
            aria-pressed={type === item.value}
            className={cn(
              "flex items-center gap-3 rounded-xl border p-4 text-left transition-colors",
              type === item.value ? "border-primary bg-primary/10" : "border-border hover:border-primary/40",
            )}
          >
            <item.icon className="h-5 w-5 shrink-0 text-primary" />
            <span>
              <span className="block font-medium">{item.label}</span>
              <span className="text-xs text-muted-foreground">{item.hint}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Choose carefully: your shop type cannot be changed after saving.</p>
        <Button type="button" onClick={save} disabled={saving} className="shrink-0 gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}
          {saving ? "Saving…" : "Save and lock shop type"}
        </Button>
      </div>
    </div>
  );
};

export default StoreTypeSettings;
