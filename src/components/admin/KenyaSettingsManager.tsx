import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdmin } from "@/contexts/AdminContext";
import { Globe, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

const FIELDS = [
  { key: "kes_per_ghs", label: "Card rate: KSh for ₵1", hint: "Kenyan fees are charged to cards in cedis at this rate. Kenyan shops and riders cannot pay until it is set." },
  { key: "rider_weekly_fee_ke", label: "Rider weekly fee (KSh)", hint: "Kenyan riders cannot subscribe until it is set." },
  { key: "delivery_base_fee_ke", label: "Delivery: first km (KSh)", hint: "" },
  { key: "delivery_per_km_ke", label: "Delivery: each extra km (KSh)", hint: "" },
  { key: "delivery_adjust_ke", label: "Delivery: rider may adjust by (KSh)", hint: "" },
] as const;
type Key = (typeof FIELDS)[number]["key"];
const KEYS = FIELDS.map((f) => f.key);
const valid = (v: string) => /^\d+(\.\d{1,2})?$/.test(v.trim()) && Number(v) > 0;

/** Kenya-only fees and the card exchange rate. Ghana's values are managed in their own cards. */
export default function KenyaSettingsManager() {
  const { isAdmin } = useAdmin();
  const qc = useQueryClient();
  const [form, setForm] = useState<Partial<Record<Key, string>>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["kenya-settings"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("platform_settings").select("key, value").in("key", KEYS);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) as Partial<Record<Key, string>>;
    },
  });
  useEffect(() => { if (data) setForm(data); }, [data]);

  const save = useMutation({
    mutationFn: async () => {
      const rows = FIELDS.filter((f) => (form[f.key] ?? "").trim() !== "").map((f) => ({ key: f.key, value: (form[f.key] ?? "").trim() }));
      const bad = rows.find((r) => !valid(r.value));
      if (bad) throw new Error("Enter amounts above zero with at most two decimal places.");
      for (const row of rows) {
        const existing = data?.[row.key];
        const { error } = existing === undefined
          ? await supabase.from("platform_settings").insert(row)
          : await supabase.from("platform_settings").update({ value: row.value, updated_at: new Date().toISOString() }).eq("key", row.key);
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["kenya-settings"] }); toast.success("Kenya settings saved"); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!isAdmin) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Globe className="h-5 w-5 text-primary" /> Kenya fees and card rate</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {FIELDS.map((f) => (
                <div key={f.key}>
                  <Label htmlFor={`ke-${f.key}`}>{f.label}</Label>
                  <Input id={`ke-${f.key}`} type="number" min="0" step="0.01" inputMode="decimal" placeholder="Not set" className="mt-1"
                    value={form[f.key] ?? ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
                  {f.hint && <p className="mt-1 text-xs text-muted-foreground">{f.hint}</p>}
                </div>
              ))}
            </div>
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} Save Kenya settings
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
