import { useParams } from '@/lib/router-compat';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Resolves the `:id` route param (a product slug or a legacy UUID) to the product's UUID. */
export function useProductIdFromParam() {
  const { id: param } = useParams<{ id: string }>();
  const isUuid = !!param && UUID_RE.test(param);
  const { data } = useQuery({
    queryKey: ['product-slug', param],
    enabled: !!param && !isUuid,
    queryFn: async () => {
      const { data } = await supabase.from('products').select('id').eq('slug', param!).maybeSingle();
      return data?.id ?? null;
    },
  });
  return { id: isUuid ? param : data ?? undefined, isUuid };
}
