import { cur } from "@/lib/money";
import { useState, useEffect, useMemo } from 'react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Package, Truck } from 'lucide-react';
import MapPicker from '@/components/maps/MapPicker';
import { haversineDistance } from '@/lib/distance';
import { suggestedDeliveryFee } from '@/lib/deliveryFee';
import { useDeliveryRates } from '@/hooks/useDeliveryRates';
import { Input } from '@/components/ui/input';
import { MapPin } from 'lucide-react';

interface StoreInfo {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  delivery_enabled?: boolean | null | undefined;
}

interface DeliveryOptionProps {
  stores: StoreInfo[];
  onDeliveryChange: (data: {
    deliveryType: 'pickup' | 'delivery';
    deliveryFee: number;
    deliveryLatitude?: number | undefined;
    deliveryLongitude?: number | undefined;
    deliveryAddress?: string | undefined;
    deliveryLandmark?: string | undefined;
  }) => void;
}

const DeliveryOption = ({ stores, onDeliveryChange }: DeliveryOptionProps) => {
  const [deliveryType, setDeliveryType] = useState<'pickup' | 'delivery'>('pickup');
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [routeInfo, setRouteInfo] = useState<Array<{ name: string; km: number; fee: number }> | null>(null);
  const [landmark, setLandmark] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (deliveryType === 'pickup') {
      onDeliveryChange({ deliveryType: 'pickup', deliveryFee: 0 });
      setRouteInfo(null);
    }
  }, [deliveryType, onDeliveryChange]);

  // Only stores that are permitted to do delivery count toward the delivery option.
  const enabledStores = useMemo(
    () => stores.filter((s) => s.delivery_enabled !== false),
    [stores]
  );

  const storesWithCoords = useMemo(
    () =>
      enabledStores.filter(
        (s): s is StoreInfo & { latitude: number; longitude: number } =>
          s.latitude != null && s.longitude != null
      ),
    [enabledStores]
  );

  const rates = useDeliveryRates();
  const storesMissingCoords = enabledStores.filter((s) => s.latitude == null || s.longitude == null);
  const storesBlockingDelivery = stores.filter((s) => s.delivery_enabled === false);
  const hasDeliveryStores =
    stores.length > 0 &&
    storesBlockingDelivery.length === 0 &&
    storesMissingCoords.length === 0;

  const storeMarkers = useMemo(
    () =>
      storesWithCoords.map((s) => ({
        name: s.name,
        latitude: s.latitude,
        longitude: s.longitude,
      })),
    [storesWithCoords]
  );

  const handleLocationSelect = (lat: number, lng: number) => {
    if (!hasDeliveryStores || storesWithCoords.length === 0) return;

    setCoords({ lat, lng });

    // Each shop sends its own rider, so estimate per shop (store pin -> buyer pin).
    const perStore = storesWithCoords.map((st) => {
      const km = haversineDistance(st.latitude, st.longitude, lat, lng);
      return { name: st.name, km, fee: suggestedDeliveryFee(km, rates) };
    });
    setRouteInfo(perStore);
    const fee = perStore.reduce((sum, r) => sum + r.fee, 0);
    setDeliveryFee(fee);

    onDeliveryChange({
      deliveryType: 'delivery',
      deliveryFee: 0, // paid to the rider in cash, not charged online
      deliveryLatitude: lat,
      deliveryLongitude: lng,
      deliveryLandmark: landmark.trim() || undefined,
    });
  };

  const handleLandmarkChange = (val: string) => {
    setLandmark(val);

    if (deliveryType === 'delivery' && coords) {
      onDeliveryChange({
        deliveryType: 'delivery',
        deliveryFee: 0,
        deliveryLatitude: coords.lat,
        deliveryLongitude: coords.lng,
        deliveryAddress: undefined,
        deliveryLandmark: val.trim() || undefined,
      });
    }
  };

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-base">Delivery Option</h3>
      <RadioGroup
        value={deliveryType}
        onValueChange={(v) => setDeliveryType(v as 'pickup' | 'delivery')}
        className="grid grid-cols-2 gap-3"
      >
        <Label
          htmlFor="pickup"
          className={`flex items-center gap-3 border rounded-xl p-4 cursor-pointer transition-colors ${
            deliveryType === 'pickup' ? 'border-primary bg-primary/5' : 'border-border'
          }`}
        >
          <RadioGroupItem value="pickup" id="pickup" />
          <Package className="h-5 w-5 text-muted-foreground" />
          <div>
            <p className="font-medium text-sm">Pick Up</p>
            <p className="text-xs text-muted-foreground">Collect from store</p>
          </div>
        </Label>

        <Label
          htmlFor="delivery"
          className={`flex items-center gap-3 border rounded-xl p-4 cursor-pointer transition-colors ${
            deliveryType === 'delivery' ? 'border-primary bg-primary/5' : 'border-border'
          } ${!hasDeliveryStores ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <RadioGroupItem value="delivery" id="delivery" disabled={!hasDeliveryStores} />
          <Truck className="h-5 w-5 text-muted-foreground" />
          <div>
            <p className="font-medium text-sm">Deliver to Me</p>
            <p className="text-xs text-muted-foreground">
              {hasDeliveryStores ? 'Pay rider in cash' : storesBlockingDelivery.length ? 'Pickup only' : 'No store map locations'}
            </p>
          </div>
        </Label>
      </RadioGroup>

      {stores.length > 0 && storesBlockingDelivery.length > 0 && (
        <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
          Delivery is unavailable because <strong>{storesBlockingDelivery.map((s) => s.name).join(', ')}</strong>{' '}
          {storesBlockingDelivery.length > 1 ? 'do not allow' : 'does not allow'} delivery.
        </p>
      )}

      {stores.length > 0 && storesMissingCoords.length > 0 && (
        <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
          Delivery isn't available yet because{' '}
          <strong>{storesMissingCoords.map((s) => s.name).join(', ')}</strong>{' '}
          {storesMissingCoords.length > 1 ? "haven't" : "hasn't"} pinned a store location on the map.
          Ask the seller to set it in Store Settings, or choose Pick Up.
        </p>
      )}

      {deliveryType === 'delivery' && hasDeliveryStores && (
        <div className="space-y-3">
          <MapPicker onLocationSelect={handleLocationSelect} storeMarkers={storeMarkers} />

          {routeInfo && (
            <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
              {routeInfo.length > 1 &&
                routeInfo.map((r) => (
                  <p key={r.name} className="text-xs text-muted-foreground">
                    {r.name}: {r.km.toFixed(1)} km · about {cur()}{r.fee.toFixed(2)}
                  </p>
                ))}
              {routeInfo.length === 1 && (
                <p className="text-xs text-muted-foreground">Distance: {routeInfo[0]?.km.toFixed(1)} km</p>
              )}
              <p>
                Estimated delivery cost: <strong>about {cur()}{deliveryFee.toFixed(2)}</strong>
              </p>
              <p className="text-xs text-muted-foreground">
                The shop's rider confirms the final fee (may differ by up to {cur()}{rates.adjust}) and you pay them in cash on delivery.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="landmark" className="text-xs">
              Landmark (optional)
            </Label>
            <Input
              id="landmark"
              value={landmark}
              onChange={(e) => handleLandmarkChange(e.target.value)}
              placeholder="e.g. Near the main gate"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default DeliveryOption;
