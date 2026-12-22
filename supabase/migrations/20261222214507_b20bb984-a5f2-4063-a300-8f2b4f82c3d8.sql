CREATE OR REPLACE FUNCTION public.has_purchased_product(_user_id uuid, _product_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT (_user_id = auth.uid() OR auth.role() = 'service_role')
    AND EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.order_items oi ON oi.order_id = o.id
      WHERE o.buyer_id = _user_id
        AND oi.product_id = _product_id
        AND o.status <> 'cancelled'
        AND (o.status = 'completed' OR o.payment_status IN ('paid', 'paid_direct'))
    )
$$;

REVOKE ALL ON FUNCTION public.has_purchased_product(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_purchased_product(uuid, uuid) TO authenticated, service_role;