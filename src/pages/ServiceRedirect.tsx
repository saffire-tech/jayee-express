import { useEffect } from 'react';
import { useNavigate, useParams } from '@/lib/router-compat';
import { supabase } from '@/integrations/supabase/client';

/** Shared service links open the shop that offers the service. */
export default function ServiceRedirect() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  useEffect(() => {
    if (!id) return;
    supabase.from('store_web_services').select('store_id, stores(slug)').eq('id', id).maybeSingle()
      .then(({ data }) => {
        const store: any = Array.isArray(data?.stores) ? data?.stores[0] : data?.stores;
        navigate(data ? `/store/${store?.slug || data.store_id}` : '/', { replace: true });
      });
  }, [id, navigate]);
  return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Opening…</div>;
}
