
-- 1. Email queue helpers: server only
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_email(text, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) TO service_role;

-- helper: is the caller an actual end user (not server / definer code)?
CREATE OR REPLACE FUNCTION public.is_end_user_caller()
RETURNS boolean LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT current_user IN ('authenticated','anon')
$$;

-- 2. Wallet balance
CREATE OR REPLACE FUNCTION public.wallet_cleared_balance(_user_id uuid)
 RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _bal numeric; _held numeric;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role'
     AND (auth.uid() IS NULL OR (_user_id <> auth.uid() AND NOT public.has_role(auth.uid(),'admin'))) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  SELECT COALESCE(balance,0) INTO _bal FROM public.wallets WHERE user_id = _user_id;
  SELECT COALESCE(SUM(wt.amount),0) INTO _held FROM public.wallet_transactions wt
    JOIN public.orders o ON o.id = wt.reference_id
   WHERE wt.user_id = _user_id AND wt.type='credit' AND o.status <> 'completed' AND o.status <> 'cancelled';
  RETURN GREATEST(COALESCE(_bal,0) - COALESCE(_held,0), 0);
END $function$;
REVOKE EXECUTE ON FUNCTION public.wallet_cleared_balance(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.wallet_cleared_balance(uuid) TO authenticated, service_role;

-- active rider membership helper
CREATE OR REPLACE FUNCTION public.is_active_store_rider(_user_id uuid, _store_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.store_riders r WHERE r.rider_user_id = _user_id AND r.store_id = _store_id AND r.status = 'active')
$$;
REVOKE EXECUTE ON FUNCTION public.is_active_store_rider(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_store_rider(uuid, uuid) TO authenticated, service_role;

-- 3. Order contacts
CREATE OR REPLACE FUNCTION public.get_order_contact(_order_id uuid)
 RETURNS TABLE(buyer_name text, buyer_phone text, courier_name text, courier_phone text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _buyer uuid; _store uuid; _courier uuid; _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN RETURN; END IF;
  SELECT o.buyer_id, o.store_id, o.delivery_person_id INTO _buyer, _store, _courier
    FROM public.orders o WHERE o.id = _order_id;
  IF NOT FOUND THEN RETURN; END IF;
  IF NOT (_uid = _buyer
          OR (_uid = _courier AND public.is_active_store_rider(_uid, _store))
          OR EXISTS (SELECT 1 FROM public.stores s WHERE s.id = _store AND s.user_id = _uid)
          OR public.has_role(_uid, 'admin'::app_role)) THEN
    RETURN;
  END IF;
  RETURN QUERY SELECT
    (SELECT full_name FROM public.profiles WHERE user_id = _buyer),
    (SELECT phone FROM public.profiles WHERE user_id = _buyer),
    (SELECT full_name FROM public.profiles WHERE user_id = _courier),
    (SELECT phone FROM public.profiles WHERE user_id = _courier);
END $function$;
REVOKE EXECUTE ON FUNCTION public.get_order_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_order_contact(uuid) TO authenticated, service_role;

-- 4. Billing requires active membership
CREATE OR REPLACE FUNCTION public.bill_delivery(_order_id uuid, _fee numeric)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _o public.orders;
BEGIN
  SELECT * INTO _o FROM public.orders WHERE id = _order_id AND delivery_person_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF NOT public.is_active_store_rider(auth.uid(), _o.store_id) THEN RAISE EXCEPTION 'You are no longer a rider for this shop'; END IF;
  IF _o.delivery_status <> 'assigned' THEN RAISE EXCEPTION 'This delivery has already been billed'; END IF;
  IF _fee IS NULL OR _fee < 0 OR abs(_fee - coalesce(_o.suggested_delivery_fee, 12)) > 3 THEN
    RAISE EXCEPTION 'Fee must be within ₵3 of the suggested fee'; END IF;
  PERFORM set_config('app.bill_delivery', '1', true);
  UPDATE public.orders SET final_delivery_fee = round(_fee, 2), delivery_billed_at = now(), delivery_status = 'accepted'
  WHERE id = _order_id;
  PERFORM set_config('app.bill_delivery', '', true);
  INSERT INTO public.notifications (user_id, type, channel, title, body, data)
  VALUES (_o.buyer_id, 'delivery_billed', 'in_app', 'Delivery fee set',
    'Your rider''s delivery fee is GH¢' || to_char(round(_fee,2), 'FM999990.00') || ', payable in cash on delivery.', jsonb_build_object('order_id', _order_id));
  RETURN jsonb_build_object('ok', true);
END $function$;

-- rider order policies
DROP POLICY IF EXISTS "Assigned riders can view their orders" ON public.orders;
CREATE POLICY "Assigned riders can view their orders" ON public.orders FOR SELECT TO authenticated
  USING (delivery_person_id = auth.uid() AND public.is_active_store_rider(auth.uid(), store_id));
DROP POLICY IF EXISTS "Delivery persons can update their accepted orders" ON public.orders;
CREATE POLICY "Delivery persons can update their accepted orders" ON public.orders FOR UPDATE TO authenticated
  USING (auth.uid() = delivery_person_id AND public.is_active_store_rider(auth.uid(), store_id))
  WITH CHECK (auth.uid() = delivery_person_id);
DROP POLICY IF EXISTS "Delivery persons can view order items for their deliveries" ON public.order_items;
CREATE POLICY "Delivery persons can view order items for their deliveries" ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id
    AND o.delivery_person_id = auth.uid() AND public.is_active_store_rider(auth.uid(), o.store_id)));

-- 5. Protected columns on stores / profiles / community_locations
CREATE OR REPLACE FUNCTION public.protect_store_columns()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_end_user_caller() OR public.has_role(auth.uid(),'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_verified := false; NEW.is_featured := false; NEW.is_suspended := false;
    NEW.subscription_expires_at := NULL; NEW.current_plan_id := NULL; NEW.monthly_fee := NULL;
    NEW.total_views := 0; NEW.total_sales := 0; NEW.product_limit := DEFAULT_LIMIT_PLACEHOLDER;
  ELSE
    NEW.user_id := OLD.user_id; NEW.is_verified := OLD.is_verified; NEW.is_featured := OLD.is_featured;
    NEW.is_suspended := OLD.is_suspended; NEW.subscription_expires_at := OLD.subscription_expires_at;
    NEW.current_plan_id := OLD.current_plan_id; NEW.monthly_fee := OLD.monthly_fee;
    NEW.product_limit := OLD.product_limit; NEW.total_views := OLD.total_views; NEW.total_sales := OLD.total_sales;
  END IF;
  RETURN NEW;
END $$;
