import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/** A rider is anyone a shop has invited or signed on (or who holds the delivery role). */
export function useDeliveryRole() {
  const { user } = useAuth();
  const [isDeliveryPerson, setIsDeliveryPerson] = useState(false);
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!user) {
      setIsDeliveryPerson(false);
      setHasActiveSubscription(false);
      setLoading(false);
      return;
    }

    const check = async () => {
      const [{ data: roleRow }, { data: links }, { data: subRow }] = await Promise.all([
        supabase.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'delivery').maybeSingle(),
        (supabase as any).from('store_riders').select('id').eq('rider_user_id', user.id).in('status', ['invited', 'active']).limit(1),
        supabase
          .from('delivery_subscriptions')
          .select('expires_at, status')
          .eq('user_id', user.id)
          .eq('status', 'active')
          .gt('expires_at', new Date().toISOString())
          .order('expires_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      setIsDeliveryPerson(!!roleRow || (links?.length ?? 0) > 0);
      setHasActiveSubscription(!!subRow);
      setLoading(false);
    };

    check();
  }, [user, version]);

  return { isDeliveryPerson, hasActiveSubscription, loading, refresh: () => setVersion((v) => v + 1) };
}
