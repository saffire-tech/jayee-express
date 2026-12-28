import { curLabel } from "@/lib/money";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdmin } from "@/contexts/AdminContext";
import { parseRiderSubscriptionFee } from "@/lib/riderSubscriptionFee";
import { Loader2, Save, Truck } from "lucide-react";
import { toast } from "sonner";

export default function RiderSubscriptionFeeManager() {
  const { isAdmin } = useAdmin();
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");
  const { data: fee, isLoading, error, refetch } = useQuery({
    queryKey: ["rider-weekly-fee"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("platform_settings")
        .select("value").eq("key", "rider_weekly_fee").single();
      if (error) throw error;
      const parsed = parseRiderSubscriptionFee(data.value);
      if (parsed === null) throw new Error("The saved weekly fee is invalid.");
      return parsed;
    },
  });

  useEffect(() => {
    if (fee !== undefined) setAmount(fee.toFixed(2));
  }, [fee]);

  const save = useMutation({
    mutationFn: async (nextFee: number) => {
      const { data, error } = await supabase.from("platform_settings")
        .update({ value: nextFee.toFixed(2), updated_at: new Date().toISOString() })
        .eq("key", "rider_weekly_fee").select("value").single();
      if (error) throw error;
      if (Number(data.value) !== nextFee) throw new Error("The weekly fee was not saved.");
      return nextFee;
    },
    onSuccess: (nextFee) => {
      qc.setQueryData(["rider-weekly-fee"], nextFee);
      setAmount(nextFee.toFixed(2));
      toast.success("Rider weekly subscription fee saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!isAdmin) return null;
  const nextFee = parseRiderSubscriptionFee(amount);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Truck className="h-5 w-5 text-primary" /> Rider Weekly Subscription
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? <Loader2 aria-label="Loading weekly fee" className="h-5 w-5 animate-spin" /> : error ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-destructive">{error.message}</p>
            <Button variant="outline" onClick={() => refetch()}>Retry</Button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault();
            if (nextFee !== null) save.mutate(nextFee);
          }}>
            <div className="space-y-2">
              <Label htmlFor="rider-weekly-fee">Weekly amount ({curLabel("GH")})</Label>
              <Input id="rider-weekly-fee" type="number" min="0.01" step="0.01" inputMode="decimal"
                value={amount} onChange={(event) => setAmount(event.target.value)} disabled={save.isPending} />
            </div>
            <Button type="submit" disabled={save.isPending || nextFee === null || nextFee === fee}>
              {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save weekly fee
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}