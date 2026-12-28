import { cur } from "@/lib/money";
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, MapPin, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { haversineDistance } from '@/lib/distance';
import { isValidRiderFee, riderFeeRange, suggestedDeliveryFee } from '@/lib/deliveryFee';
import { useDeliveryRates } from '@/hooks/useDeliveryRates';
import DeliveryMap from '@/components/maps/DeliveryMap';

interface AssignedOrder {
  id: string;
  store_id: string;
  delivery_latitude: number | null;
  delivery_longitude: number | null;
  delivery_landmark: string | null;
  suggested_delivery_fee: number | null;
  created_at: string;
  store?: { name: string; latitude: number | null; longitude: number | null } | null;
}

const BillCard = ({ order, onBilled }: { order: AssignedOrder; onBilled: () => void }) => {
  const rates = useDeliveryRates();
  const suggested = Number(order.suggested_delivery_fee ?? suggestedDeliveryFee(0, rates));
  const [fee, setFee] = useState(suggested);
  const [busy, setBusy] = useState(false);
  const { min, max } = riderFeeRange(suggested, rates);
  const km =
    order.store?.latitude != null && order.delivery_latitude != null
      ? haversineDistance(order.store.latitude, order.store.longitude!, order.delivery_latitude, order.delivery_longitude!)
      : null;

  const send = async () => {
    if (!isValidRiderFee(suggested, fee, rates)) { toast.error(`Fee must be between ${cur()}${min} and ${cur()}${max}`); return; }
    setBusy(true);
    const { error } = await (supabase.rpc as any)('bill_delivery', { _order_id: order.id, _fee: fee });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Bill sent to the customer');
    onBilled();
  };

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex justify-between text-sm">
          <span className="font-medium">{order.store?.name || 'Shop'} · #{order.id.slice(0, 8)}</span>
          {km != null && <span className="text-muted-foreground">{km.toFixed(1)} km</span>}
        </div>
        {order.delivery_latitude != null && order.store?.latitude != null && (
          <div className="h-48 rounded-lg overflow-hidden">
            <DeliveryMap
              storeLocation={{ latitude: order.store.latitude, longitude: order.store.longitude! }}
              deliveryLocation={{ latitude: order.delivery_latitude, longitude: order.delivery_longitude! }}
            />
          </div>
        )}
        {order.delivery_landmark && (
          <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{order.delivery_landmark}</p>
        )}
        <p className="text-sm">Suggested fee: <strong>{cur()}{suggested.toFixed(2)}</strong></p>
        <div className="space-y-1">
          <Label htmlFor={`fee-${order.id}`} className="text-xs">Your bill (adjust up to ±{cur()}{rates.adjust})</Label>
          <div className="flex items-center gap-2">
            <Button type="button" size="icon" variant="outline" aria-label="Lower fee" onClick={() => setFee((f) => Math.max(min, f - 1))}><Minus className="h-4 w-4" /></Button>
            <Input id={`fee-${order.id}`} type="number" step="0.5" min={min} max={max} value={fee} onChange={(e) => setFee(Number(e.target.value))} className="text-center" />
            <Button type="button" size="icon" variant="outline" aria-label="Raise fee" onClick={() => setFee((f) => Math.min(max, f + 1))}><Plus className="h-4 w-4" /></Button>
          </div>
        </div>
        <Button className="w-full" onClick={send} disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Send bill (cash on delivery)
        </Button>
      </CardContent>
    </Card>
  );
};

const AssignedDeliveries = ({ onStart, active }: { onStart: (orderId: string) => void; active: boolean }) => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<AssignedOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('orders')
      .select('id, store_id, delivery_latitude, delivery_longitude, delivery_landmark, suggested_delivery_fee, created_at')
      .eq('delivery_person_id', user.id)
      .eq('delivery_status', 'assigned')
      .order('created_at', { ascending: true });
    const rows = (data || []) as AssignedOrder[];
    const ids = [...new Set(rows.map((r) => r.store_id))];
    const { data: stores } = ids.length
      ? await supabase.from('stores').select('id, name, latitude, longitude').in('id', ids)
      : { data: [] as any[] };
    const map = new Map((stores || []).map((s: any) => [s.id, s]));
    setOrders(rows.map((r) => ({ ...r, store: map.get(r.store_id) || null })));
    setLoading(false);
  };

  useEffect(() => {
    load();
    if (!user) return;
    const channel = supabase
      .channel(`rider-assigned-${user.id}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `delivery_person_id=eq.${user.id}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]);

  if (!active) {
    return (
      <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">
        Pay your weekly subscription above to stay active and receive deliveries.
      </CardContent></Card>
    );
  }
  if (loading) return <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (orders.length === 0) {
    return <div className="text-center py-10 text-sm text-muted-foreground">No new deliveries assigned. Shops will assign orders to you here.</div>;
  }
  return (
    <div className="space-y-3">
      {orders.map((o) => (
        <BillCard key={o.id} order={o} onBilled={() => { setOrders((p) => p.filter((x) => x.id !== o.id)); onStart(o.id); }} />
      ))}
    </div>
  );
};

export default AssignedDeliveries;
